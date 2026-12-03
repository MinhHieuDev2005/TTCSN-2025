import {useEffect, useRef, useState} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {FiArrowUpRight, FiChevronDown, FiLogOut, FiMenu, FiMessageSquare, FiUser} from 'react-icons/fi';
import useAuth from '../hook/useAuth';
import LanguageSwitcher from '../components/LanguageSwitcher';
import {AdminLogo, AdminNavigation} from '../components/SideBarAdmin/SidebarAdmin';
import {useChatNotifications} from '../components/ChatNotifications';
import {useLanguage} from '../i18n/LanguageContext';

const pageTitles = {
    dashboard: 'admin.dashboard', products: 'adminProduct.title', categories: 'adminCategory.title',
    orders: 'orders.adminOrders', users: 'adminUser.title', chat: 'chat.inbox',
};

const HeaderAdmin = () => {
    const {user, clearUser} = useAuth();
    const {t} = useLanguage();
    const {count, panel, setPanel} = useChatNotifications();
    const location = useLocation();
    const fullChat = /^\/admin\/chat\/?$/i.test(location.pathname);
    const [openMenu, setOpenMenu] = useState(null);
    const account = useRef(null);
    const navigation = useRef(null);
    const pageTitle = t(pageTitles[location.pathname.split('/')[2]] || 'nav.admin');
    const displayName = user?.firstName?.trim() || user?.username?.trim() || 'Admin';
    const initial = Array.from(displayName)[0].toUpperCase();
    const messagesLabel = count > 0 ? `${t('chat.inbox')}, ${t('chat.unreadThreads', {count})}` : t('chat.inbox');
    const accountOpen = openMenu === 'account';
    const navigationOpen = openMenu === 'navigation';

    useEffect(() => { setOpenMenu(null); }, [location.key]);
    useEffect(() => {
        if (!openMenu) return;
        const menu = openMenu === 'account' ? account : navigation;
        const closeOutside = event => {
            if (!menu.current?.contains(event.target)) setOpenMenu(null);
        };
        document.addEventListener('pointerdown', closeOutside);
        return () => document.removeEventListener('pointerdown', closeOutside);
    }, [openMenu]);

    const closeOnBlur = event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpenMenu(null);
    };

    const closeOnEscape = event => {
        if (event.key !== 'Escape' || !openMenu) return;
        event.preventDefault();
        event.stopPropagation();
        setOpenMenu(null);
        event.currentTarget.querySelector('button').focus();
    };

    const handleLogout = () => {
        setOpenMenu(null);
        clearUser();
        window.location.href = '/';
    };

    return (
        <header aria-label={t('nav.admin')} data-testid="admin-header" className="admin-header">
            <div className="admin-header__inner">
                <div className="admin-header__identity">
                    <div className="admin-header__brand"><AdminLogo /></div>
                    <div className="admin-header__heading">
                        <Link to="/admin/dashboard" className="admin-header__breadcrumb">{t('nav.admin')}</Link>
                        <span className="admin-header__breadcrumb" aria-hidden="true">/</span>
                        <p data-testid="admin-page-title" className="admin-header__title" title={pageTitle}>{pageTitle}</p>
                    </div>
                </div>

                <div className="admin-header__actions">
                    <Link to="/" target="_blank" rel="noopener noreferrer" aria-label={t('admin.viewStore')} title={t('admin.viewStore')} className="admin-header__action">
                        <span className="admin-header__store-label">{t('admin.viewStore')}</span><FiArrowUpRight aria-hidden="true" />
                    </Link>
                    <div className="admin-header__locale"><LanguageSwitcher /></div>
                    <button type="button" aria-label={messagesLabel} title={messagesLabel} aria-controls={fullChat ? undefined : 'floating-chat'} aria-expanded={!fullChat && panel === 'open'} disabled={fullChat}
                        onClick={() => setPanel(panel === 'open' ? 'minimized' : 'open')} className="admin-header__action">
                        <FiMessageSquare aria-hidden="true" />
                        {count > 0 && <span aria-hidden="true" data-testid="admin-header-unread" className="admin-header__unread">{count > 99 ? '99+' : count}</span>}
                    </button>
                    <div ref={account} className="admin-header__account" onBlur={closeOnBlur} onKeyDown={closeOnEscape}>
                        <button type="button" aria-label={`${t('admin.accountMenu')}: ${displayName}`} aria-expanded={accountOpen} aria-controls="admin-account-panel"
                            onClick={() => setOpenMenu(menu => menu === 'account' ? null : 'account')} className="admin-header__action">
                            <span aria-hidden="true" className="admin-header__avatar">{initial}</span>
                            <span className="admin-header__name">{displayName}</span>
                            <FiChevronDown aria-hidden="true" className="admin-header__chevron" />
                        </button>
                        {accountOpen && <div id="admin-account-panel" className="admin-header__panel">
                            <div className="admin-header__account-details">
                                <p>{displayName}</p>
                                <p>{t('admin.roleBadge')}</p>
                            </div>
                            <Link to="/profile" onClick={() => setOpenMenu(null)} className="admin-header__panel-link">
                                <FiUser aria-hidden="true" />{t('nav.profile')}
                            </Link>
                            <button type="button" onClick={handleLogout} className="admin-header__panel-link admin-header__logout">
                                <FiLogOut aria-hidden="true" />{t('nav.logout')}
                            </button>
                        </div>}
                    </div>
                    <div ref={navigation} className="admin-header__navigation" onBlur={closeOnBlur} onKeyDown={closeOnEscape}>
                        <button type="button" aria-label={t('nav.admin')} aria-expanded={navigationOpen} aria-controls="admin-navigation-panel"
                            onClick={() => setOpenMenu(menu => menu === 'navigation' ? null : 'navigation')} className="admin-header__action">
                            <FiMenu aria-hidden="true" />
                        </button>
                        {navigationOpen && <div id="admin-navigation-panel" className="admin-header__panel">
                            <AdminNavigation />
                            <div className="admin-header__mobile-locale"><LanguageSwitcher /></div>
                        </div>}
                    </div>
                </div>
            </div>
        </header>
    );
};

export default HeaderAdmin;
