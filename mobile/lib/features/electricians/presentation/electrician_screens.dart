import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/widgets/app_refresh.dart';
import '../../../core/widgets/brand_ui.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/cards.dart';
import '../../../core/widgets/paged_list.dart';
import '../../../core/widgets/states.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/presentation/session.dart';
import '../../catalog/data/catalog_repository.dart';
import '../../catalog/presentation/catalog_screens.dart';
import '../../catalog/data/models.dart';
import '../../product/presentation/product_screens.dart';
import '../../../core/widgets/loading.dart';

class ElectriciansScreen extends ConsumerStatefulWidget {
  const ElectriciansScreen({super.key});
  @override
  ConsumerState<ElectriciansScreen> createState() => _ElectriciansState();
}

class _ElectriciansState extends ConsumerState<ElectriciansScreen> {
  String? _skill;
  bool _available = false;
  int _seed = Random().nextInt(1 << 30); // random order; new on every refresh
  String _q = '';

  @override
  Widget build(BuildContext context) {
    final repo = ref.watch(catalogRepoProvider);
    final skills = ref.watch(skillsProvider).value ?? const <Skill>[];
    final l = AppLocalizations.of(context);
    final user = ref.watch(currentUserProvider);
    return Scaffold(
      body: Column(
        children: [
          BrandHeader(
            actions: brandActions(context, provider: user?.isProvider == true),
            search: BrandSearchBar(
              field: TextField(
                textInputAction: TextInputAction.search,
                decoration: const InputDecoration(
                  hintText: 'Name, skill or area',
                  isDense: true,
                  filled: false,
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                  contentPadding: EdgeInsets.symmetric(vertical: 12),
                ),
                onSubmitted: (v) => setState(() => _q = v.trim()),
              ),
            ),
          ),
          Expanded(
            child: PagedList<ElectricianCard>(
              header: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 20, 16, 10),
                    child: Row(
                      children: [
                        const Expanded(child: SectionTitle('Skills')),
                        FilterChip(
                          label: const Text('Available now'),
                          selected: _available,
                          onSelected: (v) => setState(() => _available = v),
                        ),
                      ],
                    ),
                  ),
                  if (skills.isNotEmpty)
                    SizedBox(
                      height: 112,
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        itemCount: skills.length + 1,
                        separatorBuilder: (_, _) => const SizedBox(width: 10),
                        itemBuilder: (_, i) {
                          if (i == 0) {
                            return IconTile(
                              icon: Icons.apps_rounded,
                              label: 'All',
                              selected: _skill == null,
                              onTap: () => setState(() => _skill = null),
                            );
                          }
                          final s = skills[i - 1];
                          return IconTile(
                            icon: skillIcon(s.slug),
                            imageUrl: s.imageUrl,
                            label: s.name,
                            selected: _skill == s.slug,
                            onTap: () => setState(() => _skill = _skill == s.slug ? null : s.slug),
                          );
                        },
                      ),
                    ),
                  Padding(padding: const EdgeInsets.fromLTRB(16, 22, 16, 0), child: SectionTitle(l.navElectricians)),
                ],
              ),
              reloadKey: '$_q|$_skill|$_available|$_seed',
              onRefresh: () async {
                setState(() => _seed = Random().nextInt(1 << 30));
                ref.invalidate(skillsProvider);
                await ref.read(skillsProvider.future).then((_) {}, onError: (_) {});
              },
              load: (page) => repo.electricians(q: _q, skill: _skill, available: _available, seed: _seed, page: page),
              gap: 14,
              itemBuilder: (_, e) => ElectricianInfoCard(e),
              empty: const EmptyState(icon: Icons.engineering_outlined, title: 'No electricians found'),
            ),
          ),
        ],
      ),
    );
  }
}

class ElectricianDetailScreen extends ConsumerWidget {
  const ElectricianDetailScreen({super.key, required this.id});
  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(electricianProvider(id));
    ref.watch(contactPrefetchProvider('electricians/$id')); // so "Contact" opens instantly
    return Scaffold(
      backgroundColor: AppColors.canvas,
      body: AppRefresh(
        onRefresh: () async {
          ref.invalidate(electricianProvider(id));
          await ref.read(electricianProvider(id).future);
        },
        child: AsyncView(
          value: async,
          onRetry: () => ref.invalidate(electricianProvider(id)),
          loading: const SkeletonDetail(),
          data: (e) => ListView(
            padding: EdgeInsets.zero,
            children: [
              NavyHero(
                back: true,
                eyebrow: 'Electrician',
                title: e.fullName,
                subtitle: e.headline,
                leading: RingAvatar(url: e.avatarUrl, name: e.fullName),
                child: Padding(
                  padding: const EdgeInsets.only(top: AppSpacing.md),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          HeroChip(
                            e.isAvailable ? Icons.circle : Icons.circle_outlined,
                            e.isAvailable ? 'Available now' : 'Unavailable',
                          ),
                          const HeroChip(Icons.verified_rounded, 'Verified'),
                        ],
                      ),
                      const SizedBox(height: AppSpacing.lg),
                      HeroStats([
                        HeroStat(
                          icon: Icons.workspace_premium_outlined,
                          label: 'Experience',
                          value: e.yearsExperience == null ? '—' : '${e.yearsExperience} yrs',
                        ),
                        HeroStat(icon: Icons.bolt_rounded, label: 'Skills', value: '${e.skills.length}'),
                        HeroStat(icon: Icons.place_outlined, label: 'City', value: e.city ?? '—'),
                      ]),
                    ],
                  ),
                ),
              ),
              if (e.serviceArea != null)
                SectionCard(
                  title: 'Serves',
                  icon: Icons.map_outlined,
                  margin: _cardMargin,
                  child: Text(e.serviceArea!, style: AppText.body),
                ),
              if (e.skills.isNotEmpty)
                SectionCard(
                  title: 'Skills',
                  icon: Icons.handyman_outlined,
                  margin: _cardMargin,
                  child: Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final s in e.skills)
                        Chip(
                          avatar: Icon(skillIcon(s.slug), size: 16, color: AppColors.voltInk),
                          label: Text(s.name),
                          backgroundColor: AppColors.voltTint,
                          side: BorderSide.none,
                        ),
                    ],
                  ),
                ),
              if (e.bio != null)
                SectionCard(
                  title: 'About',
                  icon: Icons.person_outline_rounded,
                  margin: _cardMargin,
                  child: Text(e.bio!, style: AppText.body),
                ),
              if (e.portfolio.isNotEmpty)
                SectionCard(
                  title: 'Recent work',
                  icon: Icons.photo_library_outlined,
                  margin: _cardMargin,
                  child: SizedBox(
                    height: 112,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: e.portfolio.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 8),
                      itemBuilder: (_, i) => ClipRRect(
                        borderRadius: BorderRadius.circular(AppSpacing.radius),
                        child: SizedBox(width: 112, child: NetImage(e.portfolio[i], width: 300)),
                      ),
                    ),
                  ),
                ),
              const SizedBox(height: AppSpacing.lg),
            ],
          ),
        ),
      ),
      bottomNavigationBar: async.value == null
          ? null
          : BottomActionBar(
              child: AsyncFilledButton(
                onPressed: () => revealContact(context, ref, 'electricians', id),
                icon: const Icon(Icons.phone_outlined),
                label: Text(AppLocalizations.of(context).contact),
              ),
            ),
    );
  }
}

const _cardMargin = EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.lg, AppSpacing.lg, 0);
