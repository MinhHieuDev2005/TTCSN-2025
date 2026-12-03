import './SidebarAdmin.scss';
import {Link, NavLink} from 'react-router-dom';
import {FiGrid, FiLayers, FiMessageSquare, FiPackage, FiShoppingBag, FiUsers} from 'react-icons/fi';
import {useLanguage} from '../../i18n/LanguageContext';
import {useChatNotifications} from '../ChatNotifications';
import logo from '../../assets/creat-logo.png';

const navigation = [
    ['dashboard', 'admin.dashboard', FiGrid],
    ['products', 'admin.products', FiPackage],
    ['categories', 'admin.categories', FiLayers],
    ['orders', 'admin.orders', FiShoppingBag],
    ['users', 'admin.users', FiUsers],
    ['chat', 'chat.inbox', FiMessageSquare],
];

export const AdminLogo = () => (
    <Link to='/' className='admin-shell-logo'>
        <img src={logo} alt='CreaTShop' width={720} height={240} />
    </Link>
);

export const AdminNavigation = () => {
    const {t} = useLanguage();
    const {count} = useChatNotifications();

    return (
        <nav className='sidebar-admin__menu' aria-label={t('nav.admin')}>
            {navigation.map(([path, title, Icon]) => (
                <NavLink to={'/admin/' + path} key={path} className='sidebar-admin__menu-item'>
                    <Icon aria-hidden='true' />
                    <span>{t(title)}</span>
                    {path === 'chat' && count > 0 && (
                        <span aria-label={t('chat.unreadThreads', {count})} className='sidebar-admin__unread'>{count > 99 ? '99+' : count}</span>
                    )}
                </NavLink>
            ))}
        </nav>
    );
};

const SidebarAdmin = () => (
    <aside className='sidebar-admin'>
        <AdminLogo />
        <AdminNavigation />
    </aside>
);

export default SidebarAdmin;
