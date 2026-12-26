'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandIcon } from './BrandArt';

const nav = [
  { href: '/today', label: 'You', icon: 'you', routes: ['/today', '/you', '/profile'] },
  { href: '/grove', label: 'The Grove', icon: 'grove', routes: ['/grove'] },
  { href: '/products', label: 'Products', icon: 'product', routes: ['/products'] },
  {
    href: '/routines',
    label: 'Routines',
    icon: 'routine',
    routes: ['/routines', '/recommendations'],
  },
] as const;

export function BottomNav({unread=0}:{unread?:number}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary" className="alerith-nav">
      {nav.map(({ href, label, icon, routes }) => (
        <Link
          key={href}
          href={href}
          aria-current={routes.some((route) => pathname?.startsWith(route)) ? 'page' : undefined}
        >
          <span className="relative"><BrandIcon type={icon} />{icon==='grove'&&unread>0&&<span className="absolute -right-2 -top-1 rounded-full bg-[var(--citron)] text-[var(--cacao)] text-[10px] px-1 font-bold" aria-label={`${unread} unread Grove activities`}>{unread}</span>}</span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
