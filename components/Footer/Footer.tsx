import Link from "next/link";
import Logo from "@/components/Logo/Logo";
import CallButton from "@/components/CallButton/CallButton";
import css from "./Footer.module.css";

import { RESTAURANT_CLOSE_MINUTES } from "@/lib/restaurants";

import { formatMinutes } from "@/lib/deliveryTime";
import { LEGAL_ROUTES } from "@/lib/legal";
import { getClientRuntime } from "@/lib/isolationConfig.mjs";

const { adminLoginUrl } = getClientRuntime(
    process.env.NEXT_PUBLIC_SUSHIMAX_RUNTIME
);

export default function Footer() {
    const year = new Date().getFullYear();

    const kolinClose = formatMinutes(RESTAURANT_CLOSE_MINUTES.kolin);
    const jihlavaClose = formatMinutes(RESTAURANT_CLOSE_MINUTES.jihlava);

    return (
        <>
        <footer id="contacts" className={css.footer}>
            <div className={css.inner}>
                <div className={css.top}>
                    <Link href="/" className={css.logoWrapper}>
                        <Logo />
                    </Link>

                    <div className={css.columns}>
                        <div className={css.block}>
                            <h3 className={css.label}>Adresa - Kolín</h3>
                            <p className={css.value}>Karlovo náměstí 72</p>
                            <p className={css.value}>Kolín, 280 02</p>

                            <h3 className={css.label}>Adresa - Jihlava</h3>
                            <p className={css.value}>Úzká 635/1</p>
                            <p className={css.value}>Jihlava, 586 01</p>

                            <h3 className={css.label} style={{ marginTop: "20px" }}>Akceptujeme</h3>
                            <div className={css.payments}>
                                <span>💳</span>
                                <span>VISA</span>
                                <span>,&nbsp;MASTER CARD</span>
                            </div>
                        </div>

                        <div className={css.block}>
                            <h3 className={css.label}>Kolín</h3>

                            <a href="tel:+420721479332" className={css.phone}>
                                721 479 332
                            </a>

                            <div className={css.socials}>
                                <Link href="https://www.instagram.com/sushimax_Kolin.cz/">
                                    <svg className={css.instagramIcon} width="24" height="24">
                                        <use href="/sprite.svg#instagram" />
                                    </svg>
                                </Link>

                                <Link href="https://www.facebook.com/profile.php?id=100064335685391">
                                    <svg className={css.instagramIcon} width="24" height="24">
                                        <use href="/sprite.svg#facebook" />
                                    </svg>
                                </Link>
                            </div>
                            
                            <h3 className={css.label}>Jihlava</h3>

                            <a href="tel:+420777499970" className={css.phone}>
                                777 499 970
                            </a>

                            <div className={css.socials}>
                                <Link href="https://www.instagram.com/sushimax_jihlava.cz/">
                                    <svg className={css.instagramIcon} width="24" height="24">
                                        <use href="/sprite.svg#instagram" />
                                    </svg>
                                </Link>

                                <Link href="https://www.facebook.com/p/SushiMax-Jihlava-61571150205641/">
                                    <svg className={css.instagramIcon} width="24" height="24">
                                        <use href="/sprite.svg#facebook" />
                                    </svg>
                                </Link>
                            </div>
                        </div>

                        <div className={css.block}>
                            <h3 className={css.label}>Otevírací doba</h3>
                            <p className={css.value}>Pondělí – Neděle</p>
                            <p className={css.value}>Kolín: 10:00 – {kolinClose}</p>
                            <p className={css.value}>Jihlava: 10:00 – {jihlavaClose}</p>
                        </div>

                        <div className={css.block}>
                            <h3 className={css.label}>Navigace</h3>
                            <Link href="/" className={css.navLink}>Domů</Link>
                            <Link href="/menu" className={css.navLink}>Menu</Link>
                            <a href="#contacts" className={css.navLink}>Kontakt</a>
                        </div>
                    </div>
                </div>

                <div className={css.bottom}>
                    <nav
                        className={css.legalLinks}
                        aria-label="Právní informace"
                    >
                        <Link href={LEGAL_ROUTES.terms} className={css.legalLink}>
                            Obchodní podmínky
                        </Link>
                        <Link href={LEGAL_ROUTES.privacy} className={css.legalLink}>
                            Ochrana osobních údajů
                        </Link>
                        <Link href={LEGAL_ROUTES.cookies} className={css.legalLink}>
                            Zásady používání cookies
                        </Link>
                    </nav>

                    <span className={css.copy}>
                        © {year} SushiMax. Všechna práva vyhrazena.
                    </span>

                    <a
                        className={css.copy}
                        href={adminLoginUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Administrace
                    </a>

                    <a
                        className={css.copy}
                        href="https://serhiiyemets.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Web vytvořil Serhii Yemets.
                    </a>
                </div>
            </div>
        </footer>

        <CallButton />
        </>
    );
}
