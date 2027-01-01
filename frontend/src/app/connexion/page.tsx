'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, ReponseAuth } from '@/lib/api';
import { cheminSelonRole, enregistrerSession, lireUtilisateur } from '@/lib/session';
import './connexion.css';

type Onglet = 'login' | 'signup';

function Coche() {
    return (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5"
             strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m5 12 5 5L20 7" />
        </svg>
    );
}

function ChampMotDePasse(props: {
    valeur: string;
    onChange: (v: string) => void;
    placeholder: string;
    autoComplete: string;
}) {
    const [visible, setVisible] = useState(false);
    return (
        <div className="lg-pw">
            <input
                type={visible ? 'text' : 'password'}
                value={props.valeur}
                onChange={(e) => props.onChange(e.target.value)}
                placeholder={props.placeholder}
                autoComplete={props.autoComplete}
            />
            <button
                type="button"
                className="lg-eye"
                onClick={() => setVisible((v) => !v)}
                aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"
                     fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {visible ? (
                        <>
                            <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
                            <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
                            <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
                            <path d="m2 2 20 20" />
                        </>
                    ) : (
                        <>
                            <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                            <circle cx="12" cy="12" r="3" />
                        </>
                    )}
                </svg>
            </button>
        </div>
    );
}

export default function Connexion() {
    const router = useRouter();
    const [onglet, setOnglet] = useState<Onglet>('login');
    const [erreurServeur, setErreurServeur] = useState('');
    const [chargement, setChargement] = useState(false);

    // Connexion
    const [lEmail, setLEmail] = useState('');
    const [lMdp, setLMdp] = useState('');
    const [lErreurs, setLErreurs] = useState({ email: false, mdp: false });

    // Inscription
    const [s, setS] = useState({ prenom: '', nom: '', email: '', telephone: '', mdp: '', mdp2: '' });
    const [sErreurs, setSErreurs] = useState({ nom: false, email: false, mdp: false });

    useEffect(() => {
        // Déjà connecté : inutile d'afficher le formulaire.
        const u = lireUtilisateur();
        if (u) {
            router.replace(cheminSelonRole(u.role));
            return;
        }
        if (window.location.hash === '#inscription') setOnglet('signup');
    }, [router]);

    function changerOnglet(o: Onglet) {
        setOnglet(o);
        setErreurServeur('');
        window.history.replaceState(null, '', o === 'signup' ? '#inscription' : window.location.pathname);
    }

    async function terminer(chemin: string, corps: object) {
        setErreurServeur('');
        setChargement(true);
        try {
            const reponse = await api<ReponseAuth>(chemin, { method: 'POST', body: JSON.stringify(corps) });
            enregistrerSession(reponse);
            router.push(cheminSelonRole(reponse.utilisateur.role));
        } catch (err) {
            setErreurServeur(err instanceof Error ? err.message : 'Une erreur est survenue');
        } finally {
            setChargement(false);
        }
    }

    function envoyerConnexion(e: React.FormEvent) {
        e.preventDefault();
        const erreurs = { email: !lEmail.trim(), mdp: !lMdp };
        setLErreurs(erreurs);
        if (erreurs.email || erreurs.mdp) return;
        terminer('/auth/login', { email: lEmail.trim(), motDePasse: lMdp });
    }

    function envoyerInscription(e: React.FormEvent) {
        e.preventDefault();
        const erreurs = {
            nom: !s.nom.trim() || !s.prenom.trim(),
            email: !s.email.includes('@'),
            mdp: s.mdp.length < 8 || s.mdp !== s.mdp2,
        };
        setSErreurs(erreurs);
        if (erreurs.nom || erreurs.email || erreurs.mdp) return;
        terminer('/auth/register', {
            nom: s.nom.trim(),
            prenom: s.prenom.trim(),
            email: s.email.trim(),
            telephone: s.telephone.trim() || undefined,
            motDePasse: s.mdp,
        });
    }

    const connexion = onglet === 'login';

    return (
        <div className="login">
            <aside className="lg-side">
                <Link className="lg-brand" href="/">
                    <span className="brand-mark"></span>
                    <span className="lg-brand-name">E-Admin</span>
                </Link>

                <div className="lg-pitch">
                    <h2>Vos démarches, en ligne et suivies de bout en bout.</h2>
                    <p>Déposez votre demande de certificat de nationalité depuis chez vous et suivez son avancement à chaque étape.</p>
                    <ul className="lg-points">
                        <li><span className="ck"><Coche /></span>Dossier et pièces envoyés en ligne</li>
                        <li><span className="ck"><Coche /></span>Suivi de l’état de la demande</li>
                        <li><span className="ck"><Coche /></span>Certificat vérifiable par QR Code</li>
                 x   </ul>
                </div>

                <div className="lg-foot"></div>
            </aside>

            <main className="lg-main">
                <div className="lg-box">
                    <Link className="lg-back" href="/">← Retour à l’accueil</Link>

                    <div className="lg-card">
                        <h1>{connexion ? 'Bon retour' : 'Créer votre compte'}</h1>
                        <p className="lg-sub">
                            {connexion
                                ? 'Connectez-vous pour accéder à votre espace.'
                                : 'Quelques informations suffisent pour déposer votre demande.'}
                        </p>

                        <div className="lg-tabs" role="tablist">
                            <button type="button" role="tab" aria-selected={connexion} className={`lg-tab ${connexion ? 'active' : ''}`} onClick={() => changerOnglet('login')}>
                                Se connecter
                            </button>
                            <button type="button" role="tab" aria-selected={!connexion} className={`lg-tab ${!connexion ? 'active' : ''}`} onClick={() => changerOnglet('signup')}>
                                Créer un compte
                            </button>
                        </div>

                        {erreurServeur && <div className="lg-alert" role="alert">{erreurServeur}</div>}

                        {connexion ? (
                            <form onSubmit={envoyerConnexion} noValidate>
                                <label className="lg-field">
                                    <span>Adresse e-mail</span>
                                    <input type="email" value={lEmail} onChange={(e) => setLEmail(e.target.value)}
                                           placeholder="vous@exemple.com" autoComplete="email" />
                                </label>
                                {lErreurs.email && <div className="lg-err">Merci de renseigner votre e-mail.</div>}

                                <label className="lg-field">
                                    <span>Mot de passe</span>
                                    <ChampMotDePasse valeur={lMdp} onChange={setLMdp} placeholder="••••••••" autoComplete="current-password" />
                                </label>
                                {lErreurs.mdp && <div className="lg-err">Merci de renseigner votre mot de passe.</div>}

                                <button type="submit" className="lg-btn" disabled={chargement}>
                                    {chargement ? 'Connexion…' : 'Se connecter'}
                                </button>
                            </form>
                        ) : (
                            <form onSubmit={envoyerInscription} noValidate>
                                <div className="lg-row">
                                    <label className="lg-field">
                                        <span>Prénom</span>
                                        <input type="text" value={s.prenom} onChange={(e) => setS({ ...s, prenom: e.target.value })} autoComplete="given-name" />
                                    </label>
                                    <label className="lg-field">
                                        <span>Nom</span>
                                        <input type="text" value={s.nom} onChange={(e) => setS({ ...s, nom: e.target.value })} autoComplete="family-name" />
                                    </label>
                                </div>
                                {sErreurs.nom && <div className="lg-err">Merci de renseigner votre nom et prénom.</div>}

                                <label className="lg-field">
                                    <span>Adresse e-mail</span>
                                    <input type="email" value={s.email} onChange={(e) => setS({ ...s, email: e.target.value })}
                                           placeholder="vous@exemple.com" autoComplete="email" />
                                </label>
                                {sErreurs.email && <div className="lg-err">Merci de renseigner un e-mail valide.</div>}

                                <label className="lg-field">
                                    <span>Téléphone (facultatif)</span>
                                    <input type="tel" value={s.telephone} onChange={(e) => setS({ ...s, telephone: e.target.value })}
                                           placeholder="+241 …" autoComplete="tel" />
                                </label>

                                <label className="lg-field">
                                    <span>Mot de passe</span>
                                    <ChampMotDePasse valeur={s.mdp} onChange={(v) => setS({ ...s, mdp: v })}
                                                     placeholder="8 caractères minimum" autoComplete="new-password" />
                                </label>

                                <label className="lg-field">
                                    <span>Confirmer le mot de passe</span>
                                    <ChampMotDePasse valeur={s.mdp2} onChange={(v) => setS({ ...s, mdp2: v })}
                                                     placeholder="••••••••" autoComplete="new-password" />
                                </label>
                                {sErreurs.mdp && <div className="lg-err">Les mots de passe doivent correspondre (8 caractères minimum).</div>}

                                <button type="submit" className="lg-btn" disabled={chargement}>
                                    {chargement ? 'Création…' : 'Créer mon compte'}
                                </button>
                            </form>
                        )}

                        <p className="lg-note">
                            Vous êtes agent ou administrateur ? Utilisez les identifiants fournis par l’administration.
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
}