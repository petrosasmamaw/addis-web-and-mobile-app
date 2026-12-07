import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/network/api_client.dart';
import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/brand_ui.dart';
import '../../core/widgets/loading.dart';
import '../../core/widgets/states.dart';
import '../auth/presentation/session.dart';

const payPath = '/dashboard/payment';

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

class PayAccount {
  const PayAccount(this.name, this.number);
  final String name;
  final String number;
  static PayAccount? from(dynamic j) => j is Map ? PayAccount('${j['name'] ?? ''}', '${j['number'] ?? ''}') : null;
}

class Payment {
  const Payment({
    required this.method,
    required this.amount,
    required this.status,
    required this.screenshotUrl,
    required this.createdAt,
    this.reason,
    this.periodEnd,
  });
  final String method; // cbe | telebirr
  final int amount;
  final String status; // pending | approved | rejected
  final String screenshotUrl;
  final DateTime createdAt;
  final String? reason;
  final DateTime? periodEnd;

  factory Payment.fromJson(Map j) => Payment(
    method: '${j['method']}',
    amount: (j['amount'] as num).toInt(),
    status: '${j['status']}',
    screenshotUrl: '${j['screenshotUrl']}',
    createdAt: DateTime.parse('${j['createdAt']}').toLocal(),
    reason: j['rejectionReason'] as String?,
    periodEnd: j['periodEnd'] == null ? null : DateTime.parse('${j['periodEnd']}').toLocal(),
  );
}

class Billing {
  const Billing({
    required this.enabled,
    required this.status,
    required this.locked,
    required this.fee,
    required this.periodDays,
    required this.accounts,
    required this.history,
    this.paidUntil,
    this.daysLeft,
    this.pending,
    this.lastRejected,
  });
  final bool enabled;
  final String status; // off | active | due_soon | expired | unpaid
  final bool locked;
  final int fee;
  final int periodDays;
  final DateTime? paidUntil;
  final int? daysLeft;
  final Map<String, PayAccount> accounts;
  final Payment? pending;
  final Payment? lastRejected;
  final List<Payment> history;

  factory Billing.fromJson(Map<String, dynamic> j) {
    final acc = j['accounts'] as Map? ?? const {};
    return Billing(
      enabled: j['enabled'] == true,
      status: '${j['status']}',
      locked: j['locked'] == true,
      fee: (j['fee'] as num?)?.toInt() ?? 0,
      periodDays: (j['periodDays'] as num?)?.toInt() ?? 30,
      paidUntil: j['paidUntil'] == null ? null : DateTime.parse('${j['paidUntil']}').toLocal(),
      daysLeft: (j['daysLeft'] as num?)?.toInt(),
      accounts: {
        for (final m in ['cbe', 'telebirr'])
          if (acc[m] is Map) m: PayAccount.from(acc[m])!,
      },
      pending: j['pending'] is Map ? Payment.fromJson(j['pending'] as Map) : null,
      lastRejected: j['lastRejected'] is Map ? Payment.fromJson(j['lastRejected'] as Map) : null,
      history: [for (final p in (j['history'] as List? ?? const [])) Payment.fromJson(p as Map)],
    );
  }
}

class BillingRepository {
  BillingRepository(this._api);
  final Api _api;

  Future<Billing> me() => _api.get('/billing/me', (d) => Billing.fromJson(d as Map<String, dynamic>));

  Future<Billing> send({
    required String method,
    required String reference,
    required Uint8List bytes,
    required String filename,
  }) => _api.post(
    '/billing/me/payments',
    (d) => Billing.fromJson(d as Map<String, dynamic>),
    body: FormData.fromMap({
      'method': method,
      if (reference.trim().isNotEmpty) 'reference': reference.trim(),
      'image': MultipartFile.fromBytes(bytes, filename: filename),
    }),
  );
}

final billingRepoProvider = Provider((ref) => BillingRepository(ref.watch(apiProvider)));

/// The signed-in shop's / electrician's bill. Null when billing is off or not their concern yet.
final myBillingProvider = FutureProvider.autoDispose<Billing>((ref) => ref.watch(billingRepoProvider).me());

/// Bill that matters for the dashboard: only when billing is on and the account is approved.
Billing? activeBill(WidgetRef ref) {
  final user = ref.watch(currentUserProvider);
  if (user == null || !user.isProvider || user.account?.approved != true) return null;
  final b = ref.watch(myBillingProvider).value;
  return b != null && b.enabled ? b : null;
}

String birr(int n) {
  final s = n.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+$)'), (m) => '${m[1]},');
  return '$s Birr';
}

const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
String dateText(DateTime? d) => d == null ? '—' : '${_months[d.month - 1]} ${d.day}, ${d.year}';

const _methods = {
  'cbe': ('CBE (bank)', Icons.account_balance_rounded),
  'telebirr': ('Telebirr', Icons.phone_iphone_rounded),
};

/// Shown when a locked owner taps anything: says why and offers the pay button.
void payNag(BuildContext context) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        backgroundColor: AppColors.danger,
        content: const Text('Please pay your bill to use your dashboard.'),
        action: SnackBarAction(label: 'PAY', textColor: AppColors.accent, onPressed: () => context.push(payPath)),
      ),
    );
}

// ---------------------------------------------------------------------------
// Dashboard banner
// ---------------------------------------------------------------------------

class BillingBanner extends ConsumerWidget {
  const BillingBanner({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final b = activeBill(ref);
    if (b == null) return const SizedBox.shrink();
    final IconData icon;
    final String title;
    final String body;
    final Color bg;
    final Color fg;
    var button = true;
    if (b.pending != null) {
      (icon, bg, fg) = (Icons.hourglass_top_rounded, AppColors.voltTint, AppColors.voltInk);
      title = 'Payment sent. We are checking it.';
      body = b.locked
          ? 'Your dashboard opens as soon as it is approved.'
          : 'You get ${b.periodDays} more days when it is approved.';
      button = false;
    } else if (b.locked) {
      (icon, bg, fg) = (Icons.lock_rounded, AppColors.dangerTint, AppColors.danger);
      title = 'Please pay your bill';
      body = b.lastRejected?.reason != null
          ? 'Your last payment was not accepted: ${b.lastRejected!.reason}. Please send it again.'
          : 'Customers cannot see you and you cannot make changes until you pay ${birr(b.fee)}.';
    } else if (b.status == 'due_soon') {
      (icon, bg, fg) = (Icons.event_rounded, AppColors.warningTint, AppColors.warning);
      title = b.daysLeft == 1 ? 'Your plan ends tomorrow' : 'Your plan ends in ${b.daysLeft} days';
      body = 'Pay ${birr(b.fee)} before ${dateText(b.paidUntil)} so customers can still find you.';
    } else {
      return const SizedBox.shrink();
    }
    return Container(
      margin: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.md, AppSpacing.lg, 0),
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
        border: Border.all(color: fg.withValues(alpha: 0.25)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              CircleAvatar(
                radius: 18,
                backgroundColor: b.locked && b.pending == null ? AppColors.danger : AppColors.ink,
                child: Icon(icon, size: 18, color: b.locked && b.pending == null ? Colors.white : AppColors.accent),
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: AppText.label.copyWith(fontWeight: FontWeight.w800, fontSize: 15)),
                    const SizedBox(height: 2),
                    Text(body, style: AppText.small.copyWith(color: AppColors.inkSoft)),
                  ],
                ),
              ),
            ],
          ),
          if (button) ...[
            const SizedBox(height: AppSpacing.md),
            FilledButton.icon(
              key: const Key('pay-bill'),
              style: FilledButton.styleFrom(
                backgroundColor: AppColors.ink,
                foregroundColor: Colors.white,
                minimumSize: const Size.fromHeight(46),
                shape: const StadiumBorder(),
              ),
              onPressed: () => context.push(payPath),
              icon: const Icon(Icons.account_balance_wallet_rounded, color: AppColors.accent),
              label: Text(b.locked ? 'Pay bill' : 'Pay now', style: const TextStyle(fontWeight: FontWeight.w800)),
            ),
          ],
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Payment screen
// ---------------------------------------------------------------------------

class PaymentScreen extends ConsumerStatefulWidget {
  const PaymentScreen({super.key});
  @override
  ConsumerState<PaymentScreen> createState() => _PaymentScreenState();
}

class _PaymentScreenState extends ConsumerState<PaymentScreen> {
  String? _method;
  Uint8List? _bytes;
  String _filename = 'payment.jpg';
  final _ref = TextEditingController();
  bool _sending = false;
  bool _tried = false;

  @override
  void dispose() {
    _ref.dispose();
    super.dispose();
  }

  Future<void> _pick() async {
    final f = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 85, maxWidth: 2000);
    if (f == null) return;
    final bytes = await f.readAsBytes();
    setState(() {
      _bytes = bytes;
      _filename = f.name.isEmpty ? 'payment.jpg' : f.name;
    });
  }

  Future<void> _send(String? method) async {
    setState(() => _tried = true);
    if (method == null || _bytes == null) return;
    setState(() => _sending = true);
    try {
      await ref
          .read(billingRepoProvider)
          .send(method: method, reference: _ref.text, bytes: _bytes!, filename: _filename);
      ref.invalidate(myBillingProvider);
      if (!mounted) return;
      setState(() {
        _bytes = null;
        _tried = false;
        _ref.clear();
      });
      showSnack(context, 'Payment sent. We will check it soon.');
    } catch (e) {
      if (mounted) showSnack(context, AppException.from(e).message, error: true);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bill = ref.watch(myBillingProvider);
    return Scaffold(
      backgroundColor: AppColors.canvas,
      appBar: const NavyAppBar(title: 'Pay your bill'),
      body: AsyncView(
        value: bill,
        onRetry: () => ref.invalidate(myBillingProvider),
        loading: const SkeletonForm(fields: 5),
        data: (b) => RefreshIndicator(
          onRefresh: () async => ref.invalidate(myBillingProvider),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.lg, AppSpacing.lg, AppSpacing.xxl),
            children: [
              _summary(b),
              const SizedBox(height: AppSpacing.lg),
              if (!b.enabled)
                const EmptyState(
                  icon: Icons.verified_rounded,
                  title: 'Nothing to pay',
                  message: 'There is no monthly bill right now.',
                )
              else if (b.pending != null)
                _pending(b.pending!)
              else
                ..._form(b),
              if (b.history.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.xl),
                const Text('Past payments', style: AppText.h2),
                const SizedBox(height: AppSpacing.sm),
                for (final p in b.history) _historyRow(p),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _summary(Billing b) {
    final status = b.pending != null
        ? 'Checking'
        : switch (b.status) {
            'active' => 'Paid',
            'due_soon' => 'Ends soon',
            'off' => 'Free',
            _ => 'Not paid',
          };
    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        gradient: const LinearGradient(colors: [AppColors.ink, AppColors.voltInk]),
        borderRadius: BorderRadius.circular(24),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'MONTHLY BILL',
            style: TextStyle(color: AppColors.accent, fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 1.4),
          ),
          const SizedBox(height: 4),
          Text(
            birr(b.fee),
            style: const TextStyle(color: Colors.white, fontSize: 30, fontWeight: FontWeight.w900),
          ),
          Text(
            'One payment keeps you open for ${b.periodDays} days.',
            style: const TextStyle(color: Colors.white70, fontSize: 13),
          ),
          const SizedBox(height: AppSpacing.md),
          Row(
            children: [
              _chip(Icons.verified_rounded, status),
              const SizedBox(width: 8),
              _chip(Icons.event_rounded, b.paidUntil == null ? 'Not open yet' : 'Until ${dateText(b.paidUntil)}'),
            ],
          ),
        ],
      ),
    );
  }

  Widget _chip(IconData icon, String text) => Flexible(
    child: Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(99)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: AppColors.accent),
          const SizedBox(width: 5),
          Flexible(
            child: Text(
              text,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    ),
  );

  Widget _pending(Payment p) => Container(
    padding: const EdgeInsets.all(AppSpacing.lg),
    decoration: BoxDecoration(
      color: AppColors.voltTint,
      borderRadius: BorderRadius.circular(20),
      border: Border.all(color: AppColors.volt),
    ),
    child: Column(
      children: [
        const CircleAvatar(
          radius: 30,
          backgroundColor: AppColors.ink,
          child: Icon(Icons.hourglass_top_rounded, color: AppColors.accent, size: 28),
        ),
        const SizedBox(height: AppSpacing.md),
        const Text('Payment sent. We are checking it.', style: AppText.h2, textAlign: TextAlign.center),
        const SizedBox(height: 4),
        Text(
          'You sent ${birr(p.amount)} by ${_methods[p.method]?.$1 ?? p.method} on ${dateText(p.createdAt)}. '
          'You can use everything again as soon as it is approved.',
          style: AppText.body,
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: AppSpacing.md),
        ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: Image.network(p.screenshotUrl, height: 220, fit: BoxFit.contain),
        ),
      ],
    ),
  );

  List<Widget> _form(Billing b) {
    final methods = b.accounts.keys.toList();
    final method = _method ?? (methods.length == 1 ? methods.first : null);
    final acc = method == null ? null : b.accounts[method];
    return [
      if (b.lastRejected != null)
        Container(
          margin: const EdgeInsets.only(bottom: AppSpacing.md),
          padding: const EdgeInsets.all(AppSpacing.md),
          decoration: BoxDecoration(color: AppColors.dangerTint, borderRadius: BorderRadius.circular(14)),
          child: Row(
            children: [
              const Icon(Icons.error_outline_rounded, color: AppColors.danger),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Text(
                  'Your last payment was not accepted. ${b.lastRejected!.reason ?? ''}',
                  style: AppText.label,
                ),
              ),
            ],
          ),
        ),
      _Step(
        n: 1,
        title: 'Choose how you pay',
        child: methods.isEmpty
            ? const Text('Payment accounts are not ready yet. Please try again later.', style: AppText.body)
            : Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      for (final (i, m) in methods.indexed) ...[
                        if (i > 0) const SizedBox(width: AppSpacing.md),
                        Expanded(
                          child: _MethodCard(
                            key: Key('pay-$m'),
                            label: _methods[m]!.$1,
                            icon: _methods[m]!.$2,
                            selected: method == m,
                            onTap: () => setState(() => _method = m),
                          ),
                        ),
                      ],
                    ],
                  ),
                  if (_tried && method == null)
                    const Padding(
                      padding: EdgeInsets.only(top: 8),
                      child: Text('Choose CBE or Telebirr', style: TextStyle(color: AppColors.danger, fontSize: 13)),
                    ),
                ],
              ),
      ),
      if (acc != null)
        _Step(
          n: 2,
          title: 'Send ${birr(b.fee)} to this account',
          child: Column(
            children: [
              _CopyRow(label: method == 'cbe' ? 'Account number' : 'Telebirr number', value: acc.number),
              if (acc.name.isNotEmpty) _CopyRow(label: 'Name', value: acc.name),
              _CopyRow(label: 'Amount', value: birr(b.fee)),
            ],
          ),
        ),
      _Step(
        n: acc != null ? 3 : 2,
        title: 'Add the screenshot of your payment',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            InkWell(
              key: const Key('pay-photo'),
              borderRadius: BorderRadius.circular(16),
              onTap: _pick,
              child: Container(
                padding: const EdgeInsets.all(AppSpacing.lg),
                decoration: BoxDecoration(
                  color: _bytes != null ? AppColors.voltTint : AppColors.canvas,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: _bytes != null ? AppColors.volt : AppColors.line, width: 2),
                ),
                child: _bytes != null
                    ? Column(
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(12),
                            child: Image.memory(_bytes!, height: 220, fit: BoxFit.contain),
                          ),
                          const SizedBox(height: 8),
                          const Text(
                            'Tap to change photo',
                            style: TextStyle(color: AppColors.voltInk, fontWeight: FontWeight.w700),
                          ),
                        ],
                      )
                    : const Column(
                        children: [
                          CircleAvatar(
                            radius: 28,
                            backgroundColor: AppColors.voltTint,
                            child: Icon(Icons.add_photo_alternate_rounded, color: AppColors.voltInk, size: 28),
                          ),
                          SizedBox(height: 8),
                          Text('Tap to add screenshot', style: AppText.h2),
                          SizedBox(height: 2),
                          Text(
                            'The photo must show the amount and the date.',
                            style: AppText.small,
                            textAlign: TextAlign.center,
                          ),
                        ],
                      ),
              ),
            ),
            if (_tried && _bytes == null)
              const Padding(
                padding: EdgeInsets.only(top: 8),
                child: Text('Please add the screenshot', style: TextStyle(color: AppColors.danger, fontSize: 13)),
              ),
            const SizedBox(height: AppSpacing.md),
            TextField(
              controller: _ref,
              maxLength: 80,
              decoration: const InputDecoration(
                labelText: 'Transaction number (optional)',
                prefixIcon: Icon(Icons.tag_rounded, color: AppColors.voltInk),
                counterText: '',
              ),
            ),
          ],
        ),
      ),
      const SizedBox(height: AppSpacing.sm),
      FilledButton(
        key: const Key('pay-send'),
        style: FilledButton.styleFrom(
          backgroundColor: AppColors.accent,
          foregroundColor: AppColors.ink,
          minimumSize: const Size.fromHeight(56),
          shape: const StadiumBorder(),
          textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900),
        ),
        onPressed: _sending || methods.isEmpty ? null : () => _send(method),
        child: _sending
            ? const SizedBox.square(dimension: 22, child: CircularProgressIndicator(strokeWidth: 2.5))
            : const Text('Send payment'),
      ),
    ];
  }

  Widget _historyRow(Payment p) {
    final (label, fg, bg) = switch (p.status) {
      'approved' => ('Approved', AppColors.success, AppColors.successTint),
      'rejected' => ('Not accepted', AppColors.danger, AppColors.dangerTint),
      _ => ('Checking', AppColors.warning, AppColors.warningTint),
    };
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.line),
      ),
      child: Row(
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(10),
            child: Image.network(p.screenshotUrl, width: 44, height: 44, fit: BoxFit.cover),
          ),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${birr(p.amount)} · ${_methods[p.method]?.$1 ?? p.method}', style: AppText.label),
                Text(
                  [
                    dateText(p.createdAt),
                    if (p.status == 'approved' && p.periodEnd != null) 'until ${dateText(p.periodEnd)}',
                    if (p.status == 'rejected' && p.reason != null) p.reason!,
                  ].join(' · '),
                  style: AppText.small,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
            child: Text(
              label,
              style: TextStyle(color: fg, fontSize: 12, fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }
}

class _Step extends StatelessWidget {
  const _Step({required this.n, required this.title, required this.child});
  final int n;
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(bottom: AppSpacing.md),
    padding: const EdgeInsets.all(AppSpacing.lg),
    decoration: BoxDecoration(
      color: AppColors.surface,
      borderRadius: BorderRadius.circular(20),
      border: Border.all(color: AppColors.line),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            CircleAvatar(
              radius: 15,
              backgroundColor: AppColors.ink,
              child: Text(
                '$n',
                style: const TextStyle(color: AppColors.accent, fontWeight: FontWeight.w900, fontSize: 13),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(child: Text(title, style: AppText.h2)),
          ],
        ),
        const SizedBox(height: AppSpacing.md),
        child,
      ],
    ),
  );
}

class _MethodCard extends StatelessWidget {
  const _MethodCard({super.key, required this.label, required this.icon, required this.selected, required this.onTap});
  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: selected ? AppColors.ink : AppColors.canvas,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(18),
      side: BorderSide(color: selected ? AppColors.ink : AppColors.line, width: 2),
    ),
    child: InkWell(
      borderRadius: BorderRadius.circular(18),
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 18, horizontal: 8),
        child: Column(
          children: [
            CircleAvatar(
              radius: 24,
              backgroundColor: selected ? AppColors.accent : AppColors.voltTint,
              child: Icon(icon, color: selected ? AppColors.ink : AppColors.voltInk),
            ),
            const SizedBox(height: 8),
            Text(
              label,
              style: TextStyle(
                color: selected ? Colors.white : AppColors.ink,
                fontWeight: FontWeight.w800,
                fontSize: 15,
              ),
            ),
            if (selected) const Icon(Icons.check_circle_rounded, color: AppColors.accent, size: 18),
          ],
        ),
      ),
    ),
  );
}

class _CopyRow extends StatelessWidget {
  const _CopyRow({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(bottom: 8),
    padding: const EdgeInsets.fromLTRB(14, 10, 8, 10),
    decoration: BoxDecoration(color: AppColors.canvas, borderRadius: BorderRadius.circular(14)),
    child: Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label.toUpperCase(), style: AppText.small.copyWith(fontSize: 11, fontWeight: FontWeight.w700)),
              Text(
                value,
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppColors.ink),
              ),
            ],
          ),
        ),
        TextButton.icon(
          style: TextButton.styleFrom(backgroundColor: AppColors.voltTint, foregroundColor: AppColors.voltInk),
          onPressed: () {
            Clipboard.setData(ClipboardData(text: value));
            showSnack(context, 'Copied');
          },
          icon: const Icon(Icons.copy_rounded, size: 16),
          label: const Text('Copy'),
        ),
      ],
    ),
  );
}
