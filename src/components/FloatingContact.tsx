"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { whatsappLink } from "@/lib/site";

export function FloatingContact() {
  const pathname = usePathname();
  const [show, setShow] = useState(false);
  const wa = whatsappLink();

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 500);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (pathname === "/contact") return null;

  const cls = `fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-gradient-to-br from-violet to-indigo px-5 py-3.5 text-sm font-medium text-white shadow-[0_12px_40px_-8px_rgb(139_92_246/0.8)] transition-all duration-500 hover:brightness-110 ${
    show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
  }`;

  const content = (
    <>
      <MessageCircle className="size-4" aria-hidden="true" />
      {wa ? "Chat on WhatsApp" : "Let’s talk"}
    </>
  );

  return wa ? (
    <a href={wa} target="_blank" rel="noopener noreferrer" className={cls} tabIndex={show ? 0 : -1}>
      {content}
    </a>
  ) : (
    <Link href="/contact" className={cls} tabIndex={show ? 0 : -1}>
      {content}
    </Link>
  );
}
