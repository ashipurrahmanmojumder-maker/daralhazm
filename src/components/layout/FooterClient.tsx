import Link from "next/link";
import { Instagram, Facebook, ArrowRight } from "lucide-react";

interface FooterData {
  brandDesc: string;
  phone: string;
  email: string;
  address: string;
  facebook: string | null;
  instagram: string | null;
  twitter: string | null;
  newsletterTitle: string;
  newsletterDesc: string;
  copyrightText: string;
  footerLinks: Array<{ title: string; links: Array<{ name: string; href: string }> }>;
  logoUrl?: string | null;
  storeName?: string;
}

export default function FooterClient({ data }: { data: FooterData }) {
  return (
    <footer className="bg-perfume-darkGreen text-perfume-ivory">
      <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 lg:px-10 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr_1fr_1.25fr]">
          <div>
            <Link href="/" className="inline-block">
              <span className="block font-cormorant text-2xl font-semibold tracking-[0.12em]">DAR AL-HAZM</span>
              <span className="mt-1 block text-[9px] font-bold uppercase tracking-[0.48em] text-perfume-gold">Perfume</span>
            </Link>
            <p className="mt-6 max-w-sm text-sm leading-7 text-perfume-sand">
              {data.brandDesc || "Modern Arabian fragrance, presented with quiet confidence."}
            </p>
            {(data.email || data.phone || data.address) && (
              <div className="mt-5 space-y-2 text-sm text-perfume-sand">
                {data.email && <p><a href={`mailto:${data.email}`} className="hover:text-perfume-gold">{data.email}</a></p>}
                {data.phone && <p><a href={`tel:${data.phone}`} className="hover:text-perfume-gold">{data.phone}</a></p>}
                {data.address && <p>{data.address}</p>}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-perfume-gold">Shop</h2>
            <div className="mt-5 flex flex-col gap-3 text-sm text-perfume-ivory">
              <Link href="/products?category=perfumes" className="hover:text-perfume-gold">Perfumes</Link>
              <Link href="/products?category=oud-attar" className="hover:text-perfume-gold">Oud & Attar</Link>
              <Link href="/products?category=bakhoor" className="hover:text-perfume-gold">Bakhoor</Link>
              <Link href="/products?category=gift-sets" className="hover:text-perfume-gold">Gift Sets</Link>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-perfume-gold">Customer Care</h2>
            <div className="mt-5 flex flex-col gap-3 text-sm">
              <Link href="/track-order" className="hover:text-perfume-gold">Track Order</Link>
              <Link href="/delivery" className="hover:text-perfume-gold">Delivery</Link>
              <Link href="/contact" className="hover:text-perfume-gold">Contact</Link>
              <Link href="/account/settings" className="hover:text-perfume-gold">Account</Link>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-perfume-gold">The fragrance journal</h2>
            <p className="mt-5 text-sm leading-6 text-perfume-sand">
              {data.newsletterDesc || "Receive collection and brand updates when the newsletter is available."}
            </p>
            <div className="mt-5 flex border-b border-perfume-gold" aria-describedby="newsletter-status">
              <label htmlFor="footer-email" className="sr-only">Email address</label>
              <input
                id="footer-email"
                type="email"
                disabled
                placeholder="Newsletter signup unavailable"
                className="h-12 min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-perfume-sand/70 disabled:cursor-not-allowed"
              />
              <button type="button" disabled className="px-2 text-perfume-sand/50" aria-label="Newsletter signup unavailable">
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <p id="newsletter-status" className="mt-2 text-[10px] leading-5 text-perfume-sand/70">
              Newsletter signup is not connected in this preview.
            </p>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-5 border-t border-perfume-ivory/10 pt-6 text-xs text-perfume-sand sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} DAR AL-HAZM PERFUME</p>
          <div className="flex flex-wrap gap-5">
            <Link href="/privacy" className="hover:text-perfume-gold">Privacy</Link>
            <Link href="/terms" className="hover:text-perfume-gold">Terms</Link>
            <Link href="/cookies" className="hover:text-perfume-gold">Cookies</Link>
          </div>
          <div className="flex gap-3">
            {data.instagram && <a href={data.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" className="hover:text-perfume-gold"><Instagram className="h-4 w-4" /></a>}
            {data.facebook && <a href={data.facebook} target="_blank" rel="noreferrer" aria-label="Facebook" className="hover:text-perfume-gold"><Facebook className="h-4 w-4" /></a>}
          </div>
        </div>
      </div>
    </footer>
  );
}
