import { useRef, useState } from 'react';
import { Bell, CircleHelp, LogOut, Menu as MenuIcon } from 'lucide-react';
import { LOGOUT_URL } from '../config/app.js';
import { initials } from '../services/format.js';
import { useDismiss } from './useDismiss.js';

const iconButton = 'relative grid h-10 w-10 place-items-center rounded text-white transition-colors duration-200 hover:bg-white/10 aria-expanded:bg-white/10';
const menuItem = 'flex w-full items-start gap-2 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-brand-tint hover:text-brand';

function Menu({ name, openMenu, setOpenMenu, trigger, align = 'right', className = '', children }) {
  const ref = useRef(null);
  const isOpen = openMenu === name;
  useDismiss(ref, isOpen, () => setOpenMenu(''));
  return (
    <div ref={ref} className={`relative ${className}`}>
      {trigger({ 'aria-expanded': isOpen, 'aria-haspopup': 'menu', onClick: () => setOpenMenu(isOpen ? '' : name) })}
      {isOpen && (
        <div role="menu" className={`card absolute top-full z-40 mt-2 w-72 max-w-[calc(100vw-24px)] animate-rise py-1 text-ink shadow-pop ${align === 'left' ? 'left-0' : 'right-0'}`}>{children}</div>
      )}
    </div>
  );
}

// Format A app bar: logo, SPNI P2P, menu, notifications, help, avatar. On mobile the menu folds into a button.
export default function Header({ user, navItems, activeKey, onNavigate, notifications }) {
  const [openMenu, setOpenMenu] = useState('');

  return (
    <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-4 bg-navy px-6 text-white max-md:gap-1 max-md:px-2">
      <Menu
        name="nav"
        align="left"
        className="md:hidden"
        openMenu={openMenu}
        setOpenMenu={setOpenMenu}
        trigger={(props) => <button type="button" className={iconButton} aria-label="Menu" {...props}><MenuIcon size={20} aria-hidden="true" /></button>}
      >
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            role="menuitem"
            aria-current={item.key === activeKey ? 'page' : undefined}
            className={`${menuItem} items-center font-semibold ${item.key === activeKey ? 'bg-brand-tint text-brand' : ''}`}
            onClick={() => { setOpenMenu(''); onNavigate(item.path); }}
          >
            {item.label}
            {item.count > 0 && <span className="ml-auto rounded-full bg-brand px-2 text-xs text-white">{item.count}</span>}
          </button>
        ))}
      </Menu>

      <div className="flex items-center gap-2.5 whitespace-nowrap font-semibold">
        <span className="grid h-8 w-8 place-items-center rounded bg-tile text-xs font-bold">RR</span>
        SPNI P2P
        <span className="border-l border-white/25 pl-2.5 font-normal text-[#b9c6e8] max-xl:hidden">Budget portal</span>
      </div>

      <nav className="flex gap-1 max-md:hidden" aria-label="Main">
        {navItems.map((item) => {
          const active = item.key === activeKey;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onNavigate(item.path)}
              aria-current={active ? 'page' : undefined}
              className={`h-10 whitespace-nowrap rounded px-3.5 font-semibold transition-colors duration-200 ${active ? 'bg-white/15 text-white' : 'text-[#c9d3f0] hover:bg-white/10 hover:text-white'}`}
            >
              {item.label}
              {item.count > 0 && <span className="ml-1.5 inline-block min-w-5 rounded-full bg-white px-1.5 text-xs text-navy">{item.count}</span>}
            </button>
          );
        })}
      </nav>

      <div className="ml-auto flex items-center gap-1">
        <Menu
          name="notifications"
          openMenu={openMenu}
          setOpenMenu={setOpenMenu}
          trigger={(props) => (
            <button type="button" className={iconButton} aria-label={`Notifications${notifications.count ? `, ${notifications.count} new` : ''}`} {...props}>
              <Bell size={18} aria-hidden="true" />
              {notifications.count > 0 && <span className="absolute right-1.5 top-1.5 h-4 min-w-4 rounded-full bg-[#f04438] px-1 text-xs font-bold leading-4">{notifications.count}</span>}
            </button>
          )}
        >
          <div className="border-b border-line px-4 py-2.5 font-semibold">{notifications.title}</div>
          {notifications.items.length ? notifications.items.map((n) => (
            <button key={n.key} type="button" role="menuitem" className={menuItem} onClick={() => { setOpenMenu(''); n.onClick(); }}>
              <span><b className="font-semibold">{n.title}</b><br /><span className="text-xs text-muted">{n.text}</span></span>
            </button>
          )) : <p className="px-4 py-2.5 text-xs text-muted">Nothing new.</p>}
        </Menu>

        <Menu
          name="help"
          openMenu={openMenu}
          setOpenMenu={setOpenMenu}
          trigger={(props) => <button type="button" className={iconButton} aria-label="Help" {...props}><CircleHelp size={18} aria-hidden="true" /></button>}
        >
          <div className="border-b border-line px-4 py-2.5 font-semibold">How budget transfers work</div>
          <p className="px-4 pt-2.5 text-xs">Select the transfer node (R to R or O to O) first. Only commitment items of that kind are offered, and R to O transfers aren’t allowed.</p>
          <p className="px-4 py-2.5 text-xs">Transfers within one department are posted on submit. Transfers between departments go to the sending department head for approval.</p>
          <p className="px-4 pb-2.5 text-xs text-muted">Both fund centers must be in the same FM area, and the amount for each year can’t exceed the budget available.</p>
        </Menu>

        <Menu
          name="account"
          openMenu={openMenu}
          setOpenMenu={setOpenMenu}
          trigger={(props) => (
            <button type="button" className="ml-1 grid h-8 w-8 place-items-center rounded-full bg-white text-xs font-bold text-navy transition-transform duration-200 hover:scale-105" aria-label={`Account: ${user.name}`} {...props}>
              {initials(user.name)}
            </button>
          )}
        >
          <div className="border-b border-line px-4 py-3">
            <div className="font-semibold">{user.name}</div>
            <div className="text-xs text-muted">{user.roleLabel}</div>
          </div>
          <a href={LOGOUT_URL} role="menuitem" className={menuItem}><LogOut size={16} aria-hidden="true" />Sign out</a>
        </Menu>
      </div>
    </header>
  );
}
