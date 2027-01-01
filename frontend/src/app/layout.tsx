import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import './theme.css';

const corps = Inter({ subsets: ['latin'], variable: '--font-corps' });
const titre = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--font-titre' });

export const metadata: Metadata = {
    title: 'E-Admin',
    description: 'Demande de certificat de nationalité en ligne',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="fr" className={`${corps.variable} ${titre.variable}`}>
        <body>{children}</body>
        </html>
    );
}