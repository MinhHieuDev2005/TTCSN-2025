import {useEffect, useRef} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {FiMaximize2, FiMessageCircle, FiMinus, FiX} from 'react-icons/fi';
import useAuth from '../hook/useAuth';
import {useLanguage} from '../i18n/LanguageContext';
import Chat from '../pages/Chat';
import {useChatNotifications} from './ChatNotifications';

const hiddenRoutes = ['/chat', '/admin/chat', '/checkout', '/login', '/signup', '/payment/vnpay-return'];
const launcherClass = 'fixed bottom-4 right-4 z-40 inline-flex min-h-12 items-center gap-2 rounded-full bg-blue-700 px-4 py-3 text-white shadow-lg ring-2 ring-white hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 sm:bottom-5 sm:right-5';
const controlClass = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-blue-100 focus-visible:outline-blue-700';

export default function FloatingChat() {
    const {user} = useAuth();
    const {pathname} = useLocation();
    const {t} = useLanguage();
    const {count, panel, setPanel} = useChatNotifications();
    const dialog = useRef(null);
    const opener = useRef(null);
    const route = pathname.toLowerCase().replace(/\/$/, '');
    const hidden = hiddenRoutes.includes(route);
    const adminArea = route === '/admin' || route.startsWith('/admin/');
    const admin = user?.roles?.includes('ROLE_ADMIN');
    const expanded = !hidden && Boolean(user?.token) && panel === 'open';

    useEffect(() => {
        if (expanded) {
            opener.current = document.activeElement;
            dialog.current?.focus();
        }
    }, [expanded]);

    if (hidden || (adminArea && !admin)) return null;
    const fullPath = admin ? '/admin/chat' : '/chat';
    const title = t(admin ? 'chat.inbox' : 'chat.title');
    const label = count ? `${title}, ${t(admin ? 'chat.unreadThreads' : 'chat.unreadMessages', {count})}` : title;
    const icon = <><FiMessageCircle aria-hidden='true' className='text-xl' /><span className='hidden sm:inline'>{title}</span>{count > 0 && <span aria-hidden='true' className='absolute -right-1 -top-2 min-w-6 rounded-full bg-amber-300 px-1.5 py-0.5 text-center text-xs font-bold text-blue-950 ring-2 ring-white'>{count > 99 ? '99+' : count}</span>}</>;
    if (!user?.token) return route === '/contact' ? null : <Link to={fullPath} aria-label={title} className={launcherClass}>{icon}</Link>;

    const dismiss = mode => {
        setPanel(mode);
        const target = opener.current?.isConnected && opener.current !== document.body
            ? opener.current : document.querySelector('button[aria-controls="floating-chat"]');
        target?.focus();
    };
    const controls = <>
        <Link to={fullPath} onClick={() => setPanel('closed')} aria-label={t('chat.openFull')} title={t('chat.openFull')} className={controlClass}><FiMaximize2 aria-hidden='true' /></Link>
        <button type='button' onClick={() => dismiss('minimized')} aria-label={t('chat.minimize')} title={t('chat.minimize')} className={controlClass}><FiMinus aria-hidden='true' /></button>
        <button type='button' onClick={() => dismiss('closed')} aria-label={t('chat.close')} title={t('chat.close')} className={controlClass}><FiX aria-hidden='true' /></button>
    </>;

    return <>
        {((!adminArea && route !== '/contact') || panel === 'minimized') && <button type='button' aria-label={label} aria-expanded={expanded} aria-controls='floating-chat' className={launcherClass}
            onClick={() => setPanel(expanded ? 'minimized' : 'open')}>{icon}</button>}
        <section id='floating-chat' ref={dialog} tabIndex={-1} aria-label={title} hidden={!expanded}
            onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); dismiss('minimized'); } }}
            className={`fixed right-4 z-40 h-[min(34rem,65dvh)] w-[min(25rem,calc(100vw-2rem))] outline-none sm:right-5 ${adminArea ? 'bottom-4 sm:bottom-5' : 'bottom-20'}`}>
            {panel !== 'closed' && <Chat compact visible={expanded} controls={controls} />}
        </section>
    </>;
}
