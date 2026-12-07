import 'app_refresh.dart';

import 'package:flutter/material.dart';

import '../network/api_client.dart';
import '../theme/app_theme.dart';
import 'states.dart';
import 'loading.dart';

/// Infinite scroll + pull to refresh over a page loader. Change [reloadKey]
/// (e.g. the active filter) to start again from page 1.
class PagedList<T> extends StatefulWidget {
  const PagedList({
    super.key,
    required this.load,
    required this.itemBuilder,
    this.grid = false,
    this.reloadKey,
    this.empty,
    this.header,
    this.padding = const EdgeInsets.all(AppSpacing.lg),
    this.gap,
    this.onRefresh,
  });

  final Future<Paged<T>> Function(int page) load;
  final Widget Function(BuildContext, T) itemBuilder;
  final bool grid;
  final Object? reloadKey;
  final Widget? empty;
  final Widget? header;
  final EdgeInsets padding;

  /// Space between list rows; when null rows are split by a divider.
  final double? gap;

  /// Extra work to do on pull-to-refresh, e.g. reload the header's data.
  final Future<void> Function()? onRefresh;

  @override
  State<PagedList<T>> createState() => PagedListState<T>();
}

class PagedListState<T> extends State<PagedList<T>> {
  final _items = <T>[];
  int _page = 0;
  bool _hasMore = true;
  bool _loading = false;
  Object? _error;
  int _generation = 0;

  @override
  void initState() {
    super.initState();
    _next();
  }

  @override
  void didUpdateWidget(PagedList<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.reloadKey != widget.reloadKey) reload();
  }

  Future<void> reload() async {
    _generation++;
    setState(() {
      _items.clear();
      _page = 0;
      _hasMore = true;
      _error = null;
      _loading = false;
    });
    await _next();
  }

  Future<void> _next() async {
    if (_loading || !_hasMore) return;
    final gen = _generation;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await widget.load(_page + 1);
      if (!mounted || gen != _generation) return;
      setState(() {
        _items.addAll(res.items);
        _page = res.meta.page;
        _hasMore = res.hasMore;
      });
    } catch (e) {
      if (mounted && gen == _generation) setState(() => _error = e);
    } finally {
      if (mounted && gen == _generation) setState(() => _loading = false);
    }
  }

  bool _onScroll(ScrollNotification n) {
    if (n.metrics.pixels > n.metrics.maxScrollExtent - 400 && _error == null) _next();
    return false;
  }

  @override
  Widget build(BuildContext context) {
    final Widget body;
    if (_items.isEmpty && _loading) {
      body = ListView(children: [?widget.header, const SkeletonGrid()]);
    } else if (_items.isEmpty && _error != null) {
      body = ListView(
        children: [
          ?widget.header,
          const SizedBox(height: 40),
          ErrorState(error: _error!, onRetry: reload),
        ],
      );
    } else if (_items.isEmpty) {
      body = ListView(
        children: [
          ?widget.header,
          const SizedBox(height: 40),
          widget.empty ?? const EmptyState(title: 'Nothing here yet'),
        ],
      );
    } else {
      final footer = _error != null
          ? Center(
              child: TextButton(onPressed: _next, child: const Text('Couldn\'t load more. Retry')),
            )
          : _hasMore
          ? const Padding(
              padding: EdgeInsets.all(AppSpacing.lg),
              child: Center(child: BouncingDots(size: 8)),
            )
          : const SizedBox(height: AppSpacing.xl);
      body = CustomScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          if (widget.header != null) SliverToBoxAdapter(child: widget.header),
          SliverPadding(
            padding: widget.padding,
            sliver: widget.grid
                ? SliverGrid.builder(
                    gridDelegate: productGridDelegate,
                    itemCount: _items.length,
                    itemBuilder: (c, i) => widget.itemBuilder(c, _items[i]),
                  )
                : SliverList.separated(
                    itemCount: _items.length,
                    separatorBuilder: (_, _) =>
                        widget.gap != null ? SizedBox(height: widget.gap) : const Divider(height: AppSpacing.xl),
                    itemBuilder: (c, i) => widget.itemBuilder(c, _items[i]),
                  ),
          ),
          SliverToBoxAdapter(child: footer),
        ],
      );
    }
    return NotificationListener<ScrollNotification>(
      onNotification: _onScroll,
      child: AppRefresh(onRefresh: () => Future.wait([reload(), ?widget.onRefresh?.call()]), child: body),
    );
  }
}
