import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../../core/widgets/app_refresh.dart';
import '../../../core/network/api_client.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/brand_ui.dart';
import '../../../core/widgets/cards.dart';
import '../../../core/widgets/states.dart';
import '../../auth/presentation/session.dart';
import '../../billing/billing.dart';
import '../../catalog/data/catalog_repository.dart';
import '../../shop_dashboard/data/shop_repository.dart';
import '../../../core/widgets/loading.dart';

class ElectricianDashboard extends ConsumerWidget {
  const ElectricianDashboard({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);
    final me = ref.watch(myElectricianProvider);
    final locked = activeBill(ref)?.locked == true;
    Future<void> edit() async {
      if (locked) return payNag(context);
      await context.push('/dashboard/profile');
      ref.invalidate(myElectricianProvider);
      await ref.read(sessionProvider.notifier).refresh();
    }

    return Scaffold(
      body: AppRefresh(
        onRefresh: () async {
          ref.invalidate(myElectricianProvider);
          ref.invalidate(myBillingProvider);
          await Future.wait([ref.read(myElectricianProvider.future), ref.read(sessionProvider.notifier).refresh()]);
        },
        child: AsyncView(
          value: me,
          onRetry: () => ref.invalidate(myElectricianProvider),
          loading: const SkeletonDetail(),
          data: (e) {
            final d = e.data;
            final checks = {
              'Photo': e.avatarUrl != null,
              'Headline': d['headline'] != null,
              'About you': d['bio'] != null,
              'Skills': e.skillIds.isNotEmpty,
              'Service area': d['serviceArea'] != null,
              'Work photos': e.portfolio.isNotEmpty,
            };
            final done = checks.values.where((v) => v).length;
            final canEdit = e.status == 'approved' || e.status == 'rejected';
            final approved = e.status == 'approved';
            final available = d['isAvailable'] == true;
            final id = d['id'] as String?;
            return ListView(
              padding: const EdgeInsets.only(bottom: AppSpacing.xxl),
              physics: const AlwaysScrollableScrollPhysics(),
              children: [
                NavyHero(
                  eyebrow: 'Electrician',
                  title: user?.fullName ?? '',
                  subtitle: (d['headline'] as String?) ?? 'No headline yet',
                  leading: Container(
                    padding: const EdgeInsets.all(3),
                    decoration: const BoxDecoration(color: AppColors.accent, shape: BoxShape.circle),
                    child: Avatar(url: e.avatarUrl, name: user?.fullName ?? '', size: 58),
                  ),
                  actions: [
                    if (approved && id != null)
                      HeroIconButton(
                        icon: Icons.visibility_outlined,
                        tooltip: 'View my public profile',
                        onPressed: () => context.push('/electricians/$id'),
                      ),
                    if (canEdit) HeroIconButton(icon: Icons.edit_outlined, tooltip: 'Edit profile', onPressed: edit),
                  ],
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _AvailabilitySwitch(
                        value: available,
                        enabled: approved,
                        onChanged: (v) async {
                          if (locked) return payNag(context);
                          try {
                            await ref.read(shopRepoProvider).updateElectrician({'isAvailable': v});
                            ref.invalidate(myElectricianProvider);
                          } catch (err) {
                            if (context.mounted) showSnack(context, AppException.from(err).message, error: true);
                          }
                        },
                      ),
                      const SizedBox(height: 12),
                      HeroStats([
                        HeroStat(
                          icon: Icons.donut_large_rounded,
                          label: 'Profile',
                          value: '${(done * 100 / checks.length).round()}%',
                        ),
                        HeroStat(icon: Icons.handyman_outlined, label: 'Skills', value: '${e.skillIds.length}'),
                        HeroStat(
                          icon: Icons.photo_library_outlined,
                          label: 'Work photos',
                          value: '${e.portfolio.length}',
                        ),
                      ]),
                    ],
                  ),
                ),
                StatusBanner(user),
                const BillingBanner(),
                const SectionHeader('Profile checklist'),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                  child: SectionCard(
                    title: '$done of ${checks.length} complete',
                    icon: Icons.task_alt_rounded,
                    subtitle: 'Complete profiles get more calls.',
                    child: Column(
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(99),
                          child: LinearProgressIndicator(
                            minHeight: 8,
                            value: done / checks.length,
                            color: AppColors.voltInk,
                            backgroundColor: AppColors.voltTint,
                          ),
                        ),
                        const SizedBox(height: AppSpacing.md),
                        for (final c in checks.entries)
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 5),
                            child: Row(
                              children: [
                                Icon(
                                  c.value ? Icons.check_circle_rounded : Icons.radio_button_unchecked_rounded,
                                  size: 20,
                                  color: c.value ? AppColors.success : AppColors.muted,
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    c.key,
                                    style: AppText.label.copyWith(color: c.value ? AppColors.ink : AppColors.muted),
                                  ),
                                ),
                                if (!c.value)
                                  Text('To do', style: AppText.small.copyWith(color: AppColors.warning, fontSize: 12)),
                              ],
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                  child: FilledButton.icon(
                    onPressed: canEdit ? edit : null,
                    icon: const Icon(Icons.edit_outlined),
                    label: const Text('Edit profile'),
                  ),
                ),
                if (!canEdit)
                  const Padding(
                    padding: EdgeInsets.only(top: 8),
                    child: Text(
                      'You can edit your profile once it has been reviewed.',
                      style: AppText.small,
                      textAlign: TextAlign.center,
                    ),
                  ),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// Big Available / Busy toggle on the navy hero.
class _AvailabilitySwitch extends StatelessWidget {
  const _AvailabilitySwitch({required this.value, required this.enabled, required this.onChanged});
  final bool value;
  final bool enabled;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) => Container(
    key: const Key('availability'),
    padding: const EdgeInsets.fromLTRB(14, 6, 8, 6),
    decoration: BoxDecoration(
      color: Colors.white.withValues(alpha: 0.09),
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: Colors.white.withValues(alpha: 0.14)),
    ),
    child: Row(
      children: [
        AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          width: 10,
          height: 10,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: value ? const Color(0xFF4ADE80) : Colors.white38,
            boxShadow: value ? [const BoxShadow(color: Color(0x884ADE80), blurRadius: 8)] : null,
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                value ? 'Available for work' : 'Busy',
                style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 14.5),
              ),
              Text(
                enabled ? 'Customers see this on your profile.' : 'Available once approved.',
                style: TextStyle(color: Colors.white.withValues(alpha: 0.7), fontSize: 12),
              ),
            ],
          ),
        ),
        Switch(
          value: value,
          onChanged: enabled ? onChanged : null,
          activeThumbColor: AppColors.ink,
          activeTrackColor: AppColors.accent,
        ),
      ],
    ),
  );
}

class ElectricianEditorScreen extends ConsumerStatefulWidget {
  const ElectricianEditorScreen({super.key});
  @override
  ConsumerState<ElectricianEditorScreen> createState() => _EditorState();
}

class _EditorState extends ConsumerState<ElectricianEditorScreen> {
  final _form = GlobalKey<FormState>();
  final _c = {
    for (final k in ['headline', 'bio', 'yearsExperience', 'serviceArea']) k: TextEditingController(),
  };
  Set<int> _skills = {};
  bool _available = false;
  bool _filled = false;
  bool _busy = false;
  Map<String, String> _errors = {};

  ShopRepository get _repo => ref.read(shopRepoProvider);

  void _fill(MyElectrician e) {
    if (_filled) return;
    _filled = true;
    for (final k in _c.keys) {
      _c[k]!.text = e.data[k] == null ? '' : '${e.data[k]}';
    }
    _skills = {...e.skillIds};
    _available = e.data['isAvailable'] == true;
  }

  Future<void> _run(Future<void> Function() fn, {String? ok}) async {
    setState(() => _busy = true);
    try {
      await fn();
      ref.invalidate(myElectricianProvider);
      if (mounted && ok != null) showSnack(context, ok);
    } catch (e) {
      final ex = AppException.from(e);
      if (mounted) {
        setState(() => _errors = ex.fields);
        showSnack(context, ex.message, error: true);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    String? t(String k) => _c[k]!.text.trim().isEmpty ? null : _c[k]!.text.trim();
    await _run(() async {
      await _repo.updateElectrician({
        'headline': t('headline'),
        'bio': t('bio'),
        'yearsExperience': int.tryParse(_c['yearsExperience']!.text.trim()),
        'serviceArea': t('serviceArea'),
        'isAvailable': _available,
        'skillIds': _skills.toList(),
      });
      if (mounted) context.pop();
    }, ok: 'Profile saved');
  }

  Future<void> _pick({required bool avatar}) async {
    final picker = ImagePicker();
    try {
      if (avatar) {
        final f = await picker.pickImage(source: ImageSource.gallery, imageQuality: 85, maxWidth: 1200);
        if (f == null) return;
        final bytes = await f.readAsBytes();
        if (bytes.isEmpty) return;
        if (bytes.length > 5 * 1024 * 1024) {
          if (mounted) showSnack(context, 'Image must be 5 MB or smaller.', error: true);
          return;
        }
        await _run(
          () => _repo.uploadAvatar((bytes: bytes, name: f.name.isEmpty ? 'avatar.jpg' : f.name)),
          ok: 'Photo updated',
        );
      } else {
        final files = await picker.pickMultiImage(imageQuality: 85, maxWidth: 2000, limit: 10);
        if (files.isEmpty) return;
        final uploads = <UploadFile>[];
        for (final (idx, f) in files.indexed) {
          final bytes = await f.readAsBytes();
          if (bytes.isEmpty) continue;
          if (bytes.length > 5 * 1024 * 1024) {
            if (mounted) showSnack(context, '${f.name.isEmpty ? 'Photo' : f.name} is larger than 5 MB.', error: true);
            return;
          }
          uploads.add((bytes: bytes, name: f.name.isEmpty ? 'work_${idx + 1}.jpg' : f.name));
        }
        if (uploads.isNotEmpty) {
          await _run(() => _repo.uploadPortfolio(uploads), ok: 'Photos added');
        }
      }
    } catch (e) {
      if (mounted) showSnack(context, AppException.from(e).message, error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final me = ref.watch(myElectricianProvider);
    final skills = ref.watch(skillsProvider);
    final name = ref.watch(currentUserProvider)?.fullName ?? '';
    return Scaffold(
      backgroundColor: AppColors.canvas,
      appBar: const NavyAppBar(title: 'Edit profile'),
      body: AsyncView(
        value: me,
        onRetry: () => ref.invalidate(myElectricianProvider),
        loading: const SkeletonForm(),
        data: (e) {
          _fill(e);
          return Form(
            key: _form,
            child: ListView(
              padding: const EdgeInsets.all(AppSpacing.lg),
              children: [
                SectionCard(
                  title: 'Photo',
                  icon: Icons.account_circle_outlined,
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(3),
                        decoration: const BoxDecoration(gradient: brandNavyGradient, shape: BoxShape.circle),
                        child: Avatar(url: e.avatarUrl, name: name, size: 64),
                      ),
                      const SizedBox(width: AppSpacing.lg),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: _busy ? null : () => _pick(avatar: true),
                          icon: const Icon(Icons.photo_camera_outlined),
                          label: BusyLabel(busy: _busy, child: const Text('Change photo')),
                        ),
                      ),
                    ],
                  ),
                ),
                SectionCard(
                  title: 'About you',
                  icon: Icons.badge_outlined,
                  child: Column(
                    children: [
                      for (final (i, (k, label, lines, type, icon)) in [
                        ('headline', 'Headline', 1, TextInputType.text, Icons.title_rounded),
                        ('bio', 'About you', 4, TextInputType.multiline, Icons.notes_rounded),
                        ('yearsExperience', 'Years of experience', 1, TextInputType.number, Icons.timeline_rounded),
                        ('serviceArea', 'Service area', 1, TextInputType.text, Icons.place_outlined),
                      ].indexed)
                        Padding(
                          padding: EdgeInsets.only(top: i == 0 ? 0 : AppSpacing.md),
                          child: TextFormField(
                            controller: _c[k],
                            maxLines: lines,
                            keyboardType: type,
                            decoration: InputDecoration(
                              labelText: label,
                              errorText: _errors[k],
                              prefixIcon: lines == 1 ? Icon(icon, color: AppColors.voltInk) : null,
                              alignLabelWithHint: lines > 1,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                SectionCard(
                  title: 'Availability',
                  icon: Icons.event_available_outlined,
                  child: ChoiceTiles<bool>(
                    options: const [
                      (true, 'Available', Icons.check_circle_outline_rounded),
                      (false, 'Busy', Icons.do_not_disturb_on_outlined),
                    ],
                    selected: _available,
                    onChanged: (v) => setState(() => _available = v),
                  ),
                ),
                SectionCard(
                  title: 'Skills',
                  icon: Icons.handyman_outlined,
                  subtitle: 'Pick everything you do. Customers filter by these.',
                  trailing: _skills.isEmpty
                      ? null
                      : Container(
                          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                          decoration: BoxDecoration(color: AppColors.accent, borderRadius: BorderRadius.circular(99)),
                          child: Text(
                            '${_skills.length}',
                            style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.ink),
                          ),
                        ),
                  child: skills.when(
                    data: (list) => Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        for (final s in list)
                          FilterChip(
                            avatar: Icon(skillIcon(s.slug), size: 16),
                            label: Text(s.name),
                            selected: _skills.contains(s.id),
                            onSelected: (on) => setState(() => on ? _skills.add(s.id) : _skills.remove(s.id)),
                          ),
                      ],
                    ),
                    loading: () => const Skeleton(height: 32),
                    error: (err, _) => ErrorState(error: err, onRetry: () => ref.invalidate(skillsProvider)),
                  ),
                ),
                SectionCard(
                  title: 'Work photos',
                  icon: Icons.photo_library_outlined,
                  subtitle: 'Show customers jobs you have done.',
                  trailing: TextButton.icon(
                    onPressed: _busy ? null : () => _pick(avatar: false),
                    icon: const Icon(Icons.add_photo_alternate_outlined),
                    label: const Text('Add'),
                  ),
                  child: e.portfolio.isEmpty
                      ? InkWell(
                          onTap: _busy ? null : () => _pick(avatar: false),
                          borderRadius: BorderRadius.circular(AppSpacing.radius),
                          child: Container(
                            height: 96,
                            decoration: BoxDecoration(
                              gradient: brandTintGradient,
                              borderRadius: BorderRadius.circular(AppSpacing.radius),
                              border: Border.all(color: AppColors.line),
                            ),
                            child: const Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(Icons.add_a_photo_outlined, color: AppColors.voltInk),
                                SizedBox(height: 6),
                                Text('Add photos of your work', style: AppText.small),
                              ],
                            ),
                          ),
                        )
                      : GridView.count(
                          crossAxisCount: 3,
                          shrinkWrap: true,
                          physics: const NeverScrollableScrollPhysics(),
                          mainAxisSpacing: 8,
                          crossAxisSpacing: 8,
                          children: [
                            for (final p in e.portfolio)
                              Stack(
                                fit: StackFit.expand,
                                children: [
                                  NetImage(p.url, width: 300, radius: AppSpacing.radius),
                                  Positioned(
                                    right: 0,
                                    top: 0,
                                    child: IconButton(
                                      tooltip: 'Remove',
                                      onPressed: _busy ? null : () => _run(() => _repo.deletePortfolio(p.publicId)),
                                      icon: const Icon(Icons.close, color: Colors.white),
                                    ),
                                  ),
                                ],
                              ),
                          ],
                        ),
                ),
              ],
            ),
          );
        },
      ),
      bottomNavigationBar: BottomActionBar(
        child: FilledButton.icon(
          onPressed: _busy || me.value == null ? null : _save,
          icon: const Icon(Icons.check_rounded),
          label: BusyLabel(busy: _busy, child: const Text('Save profile')),
        ),
      ),
    );
  }
}
