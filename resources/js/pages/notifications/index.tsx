import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import {
    Bell,
    CalendarDays,
    CheckCircle2,
    Clock3,
    CreditCard,
    FileText,
    MessageCircle,
    Search,
    ShieldCheck,
    Sparkles,
    UserCog,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';

type NotificationItem = {
    id: number | string;
    type?: string | null;
    kind?: string | null;
    action_key?: string | null;
    severity?: 'info' | 'success' | 'warning' | 'danger' | string | null;
    audience?: string | null;
    privacy_scope?: string | null;
    title: string;
    message?: string | null;
    link?: string | null;
    read_at?: string | null;
    created_at?: string | null;
    is_unread?: boolean;
    actor?: {
        id?: number | string;
        name?: string | null;
        email?: string | null;
    } | null;
};

type PaginationLink = {
    url?: string | null;
    label?: string | null;
    active?: boolean;
};

type Feed = {
    data?: NotificationItem[];
    links?: PaginationLink[];
};

type Props = {
    notificationFeed?: Feed | NotificationItem[];
    notifications?: Feed | NotificationItem[];
    notificationFilters?: {
        q?: string;
        status?: 'all' | 'unread' | 'read' | string;
        kind?: string;
    };
    notificationStats?: Record<string, number | undefined>;
    automationLatest?: Feed | NotificationItem[];
    isClientNotificationCenter?: boolean;
    notificationKindOptions?: string[];
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Notifications', href: '/notifications' },
];

const kindLabels: Record<string, string> = {
    all: 'All Types',
    automation: 'Automation',
    bookings: 'Bookings',
    payments: 'Payments',
    calendar: 'Calendar',
    services: 'Services',
    users: 'Users / Accounts',
    account: 'My Account',
    inquiries: 'Inquiries',
    mice: 'MICE',
    deadline: 'Deadlines',
    content: 'Content',
    system: 'System',
};

function collection(value: unknown): NotificationItem[] {
    if (Array.isArray(value)) return value as NotificationItem[];

    if (value && typeof value === 'object' && Array.isArray((value as { data?: unknown[] }).data)) {
        return (value as { data: NotificationItem[] }).data;
    }

    return [];
}

function linksOf(value: unknown): PaginationLink[] {
    if (value && typeof value === 'object' && Array.isArray((value as { links?: PaginationLink[] }).links)) {
        return (value as { links: PaginationLink[] }).links;
    }

    return [];
}

function cleanLabel(value?: string | null) {
    return String(value || 'system')
        .replaceAll('_', ' ')
        .replaceAll('-', ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function compactDateTime(value?: string | null) {
    if (!value) return '—';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat('en-PH', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    }).format(date);
}

function notificationIcon(type?: string | null, kind?: string | null) {
    const normalized = `${type || ''} ${kind || ''}`.toLowerCase();

    if (normalized.includes('payment')) return CreditCard;
    if (normalized.includes('booking')) return ShieldCheck;
    if (normalized.includes('calendar')) return CalendarDays;
    if (normalized.includes('mice')) return FileText;
    if (normalized.includes('inquiry')) return MessageCircle;
    if (normalized.includes('user') || normalized.includes('account') || normalized.includes('role')) return UserCog;

    return Bell;
}

function toneClass(severity?: string | null) {
    const normalized = String(severity || 'info').toLowerCase();

    if (['success', 'good', 'approved'].includes(normalized)) {
        return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-100';
    }

    if (['danger', 'error', 'rejected', 'declined'].includes(normalized)) {
        return 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-100';
    }

    if (['warning', 'warn', 'due'].includes(normalized)) {
        return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100';
    }

    return 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-400/20 dark:bg-sky-400/10 dark:text-sky-100';
}

function plainPaginationLabel(label?: string | null) {
    return String(label || '')
        .replace(/<[^>]*>/g, '')
        .replace(/&laquo;/g, '‹')
        .replace(/&raquo;/g, '›')
        .replace(/&amp;/g, '&')
        .trim();
}

function statValue(stats: Record<string, number | undefined> | undefined, ...keys: string[]) {
    for (const key of keys) {
        const value = stats?.[key];

        if (typeof value === 'number') return value;
    }

    return 0;
}

function NotificationCard({ item }: { item: NotificationItem }) {
    const Icon = notificationIcon(item.type, item.kind);
    const unread = Boolean(item.is_unread || !item.read_at);
    const openHref = `/notifications/${item.id}/open`;

    return (
        <article
            className={`min-w-0 rounded-[1.35rem] border p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-4 ${
                unread
                    ? 'border-[#d9c7a6] bg-[#fffaf0] dark:border-[#f1d89b]/30 dark:bg-[#f1d89b]/8'
                    : 'border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.045]'
            }`}
        >
            <div className="flex min-w-0 gap-3">
                <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl border ${toneClass(item.severity)}`}>
                    <Icon className="h-5 w-5" />
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex rounded-full border px-2 py-1 text-[10px] font-black uppercase tracking-[0.14em] ${toneClass(item.severity)}`}>
                            {cleanLabel(item.kind || item.type)}
                        </span>

                        {unread ? (
                            <span className="inline-flex rounded-full bg-[#2f2517] px-2 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-white dark:bg-white dark:text-[#17120b]">
                                New
                            </span>
                        ) : null}

                        <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-white/44">
                            <Clock3 className="h-3.5 w-3.5" />
                            {compactDateTime(item.created_at)}
                        </span>
                    </div>

                    <h2 className="mt-3 text-base font-bold tracking-[-0.02em] text-slate-950 dark:text-white">
                        {item.title || 'System notification'}
                    </h2>

                    {item.message ? (
                        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-white/58">
                            {item.message}
                        </p>
                    ) : null}

                    {item.actor?.name ? (
                        <p className="mt-2 text-xs text-slate-500 dark:text-white/42">
                            From {item.actor.name}
                        </p>
                    ) : null}

                    <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                        <Link
                            href={openHref}
                            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full bg-[#2f2517] px-4 text-xs font-bold uppercase tracking-[0.12em] text-white transition hover:bg-[#4a3921] dark:bg-white dark:text-[#17120b] sm:w-auto"
                        >
                            {unread ? 'Open / Mark Read' : 'Open'}
                        </Link>

                        {item.link ? (
                            <Link
                                href={item.link}
                                className="inline-flex min-h-10 w-full items-center justify-center rounded-full border border-[#d9c7a6]/70 bg-white px-4 text-xs font-bold uppercase tracking-[0.12em] text-[#2f2517] transition hover:bg-[#f7f0e3] dark:border-white/10 dark:bg-white/7 dark:text-white dark:hover:bg-white/12 sm:w-auto"
                            >
                                Related Page
                            </Link>
                        ) : null}
                    </div>
                </div>
            </div>
        </article>
    );
}

export default function NotificationsIndex(props: Props) {
    const feedSource = props.notificationFeed ?? props.notifications;
    const feed = useMemo(() => collection(feedSource), [feedSource]);
    const links = useMemo(() => linksOf(feedSource), [feedSource]);
    const automation = useMemo(() => collection(props.automationLatest), [props.automationLatest]);
    const kindOptions = props.notificationKindOptions?.length ? props.notificationKindOptions : ['all', 'bookings', 'payments', 'mice', 'deadline', 'system'];

    const [q, setQ] = useState(props.notificationFilters?.q ?? '');
    const [status, setStatus] = useState(props.notificationFilters?.status ?? 'all');
    const [kind, setKind] = useState(props.notificationFilters?.kind ?? 'all');

    const stats = props.notificationStats ?? {};
    const unread = statValue(stats, 'unread', 'unread_count');
    const total = statValue(stats, 'total', 'all');
    const read = statValue(stats, 'read', 'read_count');

    function submit(event: FormEvent) {
        event.preventDefault();

        router.get(
            '/notifications',
            { q, status, kind },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    }

    function markAllRead() {
        router.post('/notifications/read-all', {}, { preserveScroll: true });
    }

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Notifications" />

            <div className="mx-auto w-full max-w-7xl py-4 sm:py-6">
                <section className="overflow-hidden rounded-[1.75rem] border border-[#d9c7a6]/70 bg-[#fffaf0] shadow-[0_24px_80px_rgba(47,37,23,0.10)] dark:border-white/10 dark:bg-white/[0.055]">
                    <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                        <div>
                            <div className="inline-flex items-center gap-2 rounded-full border border-[#d9c7a6]/70 bg-white px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-[#9d7b3d] dark:border-white/10 dark:bg-white/7 dark:text-[#f1d89b]">
                                <Bell className="h-3.5 w-3.5" />
                                Notification Center
                            </div>

                            <h1 className="mt-4 text-3xl font-black tracking-[-0.06em] text-[#21180d] dark:text-white sm:text-4xl">
                                System updates and actions
                            </h1>

                            <p className="mt-3 max-w-3xl text-sm leading-7 text-[#6e604c] dark:text-white/58">
                                Review booking, payment, MICE, calendar, account, and automation notifications in one clearer workspace.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={markAllRead}
                            disabled={unread <= 0}
                            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#2f2517] px-5 text-sm font-semibold text-white transition hover:bg-[#4a3921] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-white dark:text-[#17120b] sm:w-auto"
                        >
                            <CheckCircle2 className="h-4 w-4" />
                            Mark all as read
                        </button>
                    </div>

                    <div className="grid border-t border-[#eadcc2] dark:border-white/10 sm:grid-cols-3">
                        {[
                            ['Total', total || feed.length, 'All loaded messages'],
                            ['Unread', unread, 'Needs attention'],
                            ['Read', read, 'Already opened'],
                        ].map(([label, value, helper]) => (
                            <div key={label} className="border-b border-[#eadcc2] px-5 py-4 last:border-b-0 dark:border-white/10 sm:border-b-0 sm:border-r sm:last:border-r-0">
                                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#9d7b3d] dark:text-[#f1d89b]">{label}</p>
                                <strong className="mt-1 block text-2xl font-black text-[#21180d] dark:text-white">{value}</strong>
                                <span className="text-xs text-[#6e604c] dark:text-white/44">{helper}</span>
                            </div>
                        ))}
                    </div>
                </section>

                <form onSubmit={submit} className="mt-5 grid gap-3 rounded-[1.35rem] border border-slate-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-white/[0.045] sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_180px_220px_auto]">
                    <label className="flex min-h-11 items-center gap-2 rounded-full border border-slate-200 px-4 dark:border-white/10">
                        <Search className="h-4 w-4 text-slate-400" />
                        <input
                            value={q}
                            onChange={(event) => setQ(event.target.value)}
                            placeholder="Search title, message, or type..."
                            className="min-w-0 flex-1 bg-transparent text-sm outline-none dark:text-white"
                        />
                    </label>

                    <select value={status} onChange={(event) => setStatus(event.target.value)} className="min-h-11 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold dark:border-white/10 dark:bg-white/7 dark:text-white">
                        <option value="all">All status</option>
                        <option value="unread">Unread only</option>
                        <option value="read">Read only</option>
                    </select>

                    <select value={kind} onChange={(event) => setKind(event.target.value)} className="min-h-11 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold dark:border-white/10 dark:bg-white/7 dark:text-white">
                        {kindOptions.map((option) => (
                            <option key={option} value={option}>
                                {kindLabels[option] ?? cleanLabel(option)}
                            </option>
                        ))}
                    </select>

                    <button type="submit" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#2f2517] px-5 text-sm font-semibold text-white transition hover:bg-[#4a3921] dark:bg-white dark:text-[#17120b] sm:col-span-2 lg:col-span-1">
                        <Search className="h-4 w-4" />
                        Apply
                    </button>
                </form>

                <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
                    <main className="grid gap-3">
                        {feed.length > 0 ? (
                            feed.map((item) => <NotificationCard key={item.id} item={item} />)
                        ) : (
                            <div className="rounded-[1.35rem] border border-dashed border-slate-300 bg-white p-10 text-center dark:border-white/10 dark:bg-white/[0.045]">
                                <Bell className="mx-auto h-9 w-9 text-slate-400" />
                                <h2 className="mt-4 text-lg font-bold text-slate-950 dark:text-white">No notifications found</h2>
                                <p className="mt-2 text-sm text-slate-500 dark:text-white/50">Try changing the search or filter options.</p>
                            </div>
                        )}

                        {links.length > 3 ? (
                            <div className="flex flex-wrap gap-2 pt-2">
                                {links.map((link, index) => {
                                    const label = plainPaginationLabel(link.label);

                                    return link.url ? (
                                        <Link
                                            key={`${label}-${index}`}
                                            href={link.url}
                                            preserveScroll
                                            className={`inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border px-3 text-xs font-bold ${
                                                link.active
                                                    ? 'border-[#2f2517] bg-[#2f2517] text-white dark:border-white dark:bg-white dark:text-[#17120b]'
                                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/7 dark:text-white'
                                            }`}
                                        >
                                            {label}
                                        </Link>
                                    ) : (
                                        <span key={`${label}-${index}`} className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-400 dark:border-white/10 dark:bg-white/[0.035]">
                                            {label}
                                        </span>
                                    );
                                })}
                            </div>
                        ) : null}
                    </main>

                    <aside className="space-y-4 xl:sticky xl:top-24 xl:h-fit">
                        <div className="rounded-[1.35rem] border border-[#d9c7a6]/70 bg-[#fffaf0] p-4 dark:border-white/10 dark:bg-white/[0.055]">
                            <div className="flex items-center gap-2">
                                <Sparkles className="h-4 w-4 text-[#9d7b3d] dark:text-[#f1d89b]" />
                                <h2 className="text-sm font-black uppercase tracking-[0.16em] text-[#2f2517] dark:text-white">Priority guide</h2>
                            </div>
                            <p className="mt-3 text-sm leading-6 text-[#6e604c] dark:text-white/56">
                                Unread messages stay highlighted. Opening a notification automatically marks it as read and redirects to its related record when a link exists.
                            </p>
                        </div>

                        {!props.isClientNotificationCenter && automation.length > 0 ? (
                            <div className="rounded-[1.35rem] border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.045]">
                                <h2 className="text-sm font-black uppercase tracking-[0.16em] text-slate-700 dark:text-white">Recent automation</h2>
                                <div className="mt-3 grid gap-2">
                                    {automation.map((item) => (
                                        <Link key={item.id} href={`/notifications/${item.id}/open`} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm transition hover:bg-white dark:border-white/10 dark:bg-white/[0.035] dark:hover:bg-white/[0.07]">
                                            <strong className="line-clamp-1 text-slate-950 dark:text-white">{item.title}</strong>
                                            <span className="mt-1 block text-xs text-slate-500 dark:text-white/42">{compactDateTime(item.created_at)}</span>
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        ) : null}
                    </aside>
                </div>
            </div>
        </AppLayout>
    );
}
