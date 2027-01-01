'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ErreurApi, Utilisateur } from '@/lib/api';
import { cheminSelonRole, deconnecter, lireUtilisateur } from '@/lib/session';
import { formaterJour } from '@/lib/agent';
import '../agent/agent.css';
import Journal from './Journal';
import Statistiques from './Statistiques';
import Demandes from './Demandes';
import Frais from './Frais';

type AgentLigne = {
    id: string;
    nom: string;
    prenom: string;
    email: string;
    telephone: string | null;
    actif: boolean;
    dateCreation: string;
    _count: { demandesPrises: number };
};

const FORM_VIDE = { prenom: '', nom: '', email: '', telephone: '', motDePasse: '' };

// Mot de passe temporaire aléatoire (sans caractères ambigus comme 0/O ou 1/l)
function genererMotDePasse() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const octets = crypto.getRandomValues(new Uint8Array(12));
    return Array.from(octets, (o) => alphabet[o % alphabet.length]).join('');
}

export default function EspaceAdmin() {
    const router = useRouter();
    const [utilisateur, setUtilisateur] = useState<Utilisateur | null>(null);
    const [agents, setAgents] = useState<AgentLigne[]>([]);
    const [chargement, setChargement] = useState(true);
    const [erreurChargement, setErreurChargement] = useState('');
    const [ouvert, setOuvert] = useState(false);
    const [form, setForm] = useState(FORM_VIDE);
    const [erreurs, setErreurs] = useState<string[]>([]);
    const [envoi, setEnvoi] = useState(false);
    const [cree, setCree] = useState<{ email: string; motDePasse: string } | null>(null);
    const [enCours, setEnCours] = useState<string | null>(null);
    const [toast, setToast] = useState('');
    const [vue, setVue] = useState<'STATS' | 'DEMANDES' | 'AGENTS' | 'JOURNAL' | 'FRAIS'>('STATS');

    useEffect(() => {
        const u = lireUtilisateur();
        if (!u) router.replace('/connexion');
        else if (u.role !== 'ADMIN') router.replace(cheminSelonRole(u.role));
        else setUtilisateur(u);
    }, [router]);

    useEffect(() => {
        if (!utilisateur) return;
        api<AgentLigne[]>('/admin/agents')
            .then(setAgents)
            .catch((e) => setErreurChargement(e instanceof Error ? e.message : 'Chargement impossible.'))
            .finally(() => setChargement(false));
    }, [utilisateur]);

    function notifier(message: string) {
        setToast(message);
        setTimeout(() => setToast(''), 3000);
    }

    async function creer(e: React.FormEvent) {
        e.preventDefault();
        setErreurs([]);
        setEnvoi(true);
        try {
            const a = await api<AgentLigne>('/admin/agents', {
                method: 'POST',
                body: JSON.stringify({ ...form, telephone: form.telephone.trim() || undefined }),
            });
            setAgents((l) => [a, ...l]);
            setCree({ email: a.email, motDePasse: form.motDePasse });
            setForm(FORM_VIDE);
            setOuvert(false);
        } catch (err) {
            setErreurs(err instanceof ErreurApi ? err.messages : ['Une erreur est survenue.']);
        } finally {
            setEnvoi(false);
        }
    }

    async function changerStatut(a: AgentLigne) {
        const actif = !a.actif;
        if (
            !actif &&
            !window.confirm(
                `Désactiver ${a.prenom} ${a.nom} ? Son compte ne pourra plus se connecter et ses dossiers en traitement retourneront dans la liste commune.`,
            )
        ) {
            return;
        }
        setEnCours(a.id);
        try {
            const r = await api<{ agent: AgentLigne; liberes: number }>(`/admin/agents/${a.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ actif }),
            });
            setAgents((l) => l.map((x) => (x.id === a.id ? r.agent : x)));
            notifier(
                actif
                    ? 'Compte réactivé.'
                    : r.liberes > 0
                        ? `Compte désactivé. ${r.liberes} dossier(s) remis dans la liste commune.`
                        : 'Compte désactivé.',
            );
        } catch (err) {
            notifier(err instanceof Error ? err.message : 'Action impossible.');
        } finally {
            setEnCours(null);
        }
    }

    if (!utilisateur) return null;

    const nbActifs = agents.filter((a) => a.actif).length;
    const initiales = `${utilisateur.prenom.charAt(0)}${utilisateur.nom.charAt(0)}`;

    return (
        <div className="agent">
            <div className="app">
                <aside className="sidebar">
                    <div className="brand">
                        <div className="brand-mark"></div>
                        <div>
                            <div className="brand-name">E-ADMIN</div>
                            <div className="brand-sub">Espace administrateur</div>
                        </div>
                    </div>
                    <button type="button" className={`nav-item ${vue === 'STATS' ? 'active' : ''}`} onClick={() => setVue('STATS')}>Tableau de bord</button>
                    <button type="button" className={`nav-item ${vue === 'DEMANDES' ? 'active' : ''}`} onClick={() => setVue('DEMANDES')}>Demandes</button>
                    <button type="button" className={`nav-item ${vue === 'AGENTS' ? 'active' : ''}`} onClick={() => setVue('AGENTS')}>
                        Agents <span className="count">{agents.length}</span>
                    </button>
                    <button type="button" className={`nav-item ${vue === 'FRAIS' ? 'active' : ''}`} onClick={() => setVue('FRAIS')}>Frais de dossier</button>
                    <button type="button" className={`nav-item ${vue === 'JOURNAL' ? 'active' : ''}`} onClick={() => setVue('JOURNAL')}>Journal d’audit</button>
                    <div className="sidebar-footer">
                        <button type="button" className="nav-item" onClick={() => { deconnecter(); router.push('/connexion'); }}>
                            Déconnexion
                        </button>
                    </div>
                </aside>

                <main className="main">
                    <div className="topbar">
                        <h1>{{ STATS: 'Tableau de bord', DEMANDES: 'Toutes les demandes', AGENTS: 'Gestion des agents', FRAIS: 'Frais de dossier', JOURNAL: 'Journal d’audit' }[vue]}</h1>
                        <div className="agent-chip">
                            <div className="avatar">{initiales}</div>
                            <span>{utilisateur.prenom} {utilisateur.nom}</span>
                        </div>
                    </div>

                    {vue === 'STATS' && <Statistiques />}
                    {vue === 'DEMANDES' && <Demandes agents={agents.filter((a) => a.actif)} />}
                    {vue === 'FRAIS' && <Frais />}
                    {vue === 'JOURNAL' && <Journal />}                    <div className="content" hidden={vue !== 'AGENTS'}>
                        <div className="kpis">
                            <div className="kpi"><div className="n">{agents.length}</div><div className="l">Agents</div></div>
                            <div className="kpi"><div className="n">{nbActifs}</div><div className="l">Actifs</div></div>
                            <div className="kpi"><div className="n">{agents.length - nbActifs}</div><div className="l">Désactivés</div></div>
                        </div>

                        {cree && (
                            <div className="note-info">
                                <strong>Compte créé pour {cree.email}.</strong> Mot de passe temporaire :{' '}
                                <span className="mono">{cree.motDePasse}</span>
                                <br />
                                Il ne sera plus affiché : communiquez-le à l’agent par un canal sûr.{' '}
                                <button type="button" className="link-action" onClick={() => setCree(null)}>Fermer</button>
                            </div>
                        )}

                        <div className="barre">
                            <p className="hint" style={{ margin: 0 }}>
                                Un compte désactivé ne peut plus se connecter, y compris s’il est déjà connecté.
                            </p>
                            {!ouvert && (
                                <button type="button" className="btn primary" onClick={() => { setOuvert(true); setCree(null); }}>
                                    Créer un agent
                                </button>
                            )}
                        </div>

                        {ouvert && (
                            <form className="card" onSubmit={creer} style={{ marginBottom: 18 }}>
                                <h2>Nouvel agent</h2>
                                <div className="form-grille">
                                    <label className="champ">
                                        <span>Prénom</span>
                                        <input value={form.prenom} onChange={(e) => setForm({ ...form, prenom: e.target.value })} required />
                                    </label>
                                    <label className="champ">
                                        <span>Nom</span>
                                        <input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} required />
                                    </label>
                                    <label className="champ">
                                        <span>Adresse e-mail</span>
                                        <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                                    </label>
                                    <label className="champ">
                                        <span>Téléphone (facultatif)</span>
                                        <input type="tel" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} />
                                    </label>
                                    <label className="champ" style={{ gridColumn: '1 / -1' }}>
                                        <span>Mot de passe temporaire</span>
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            <input
                                                className="mono"
                                                value={form.motDePasse}
                                                onChange={(e) => setForm({ ...form, motDePasse: e.target.value })}
                                                minLength={8}
                                                required
                                            />
                                            <button type="button" className="btn" style={{ flexShrink: 0 }} onClick={() => setForm({ ...form, motDePasse: genererMotDePasse() })}>
                                                Générer
                                            </button>
                                        </div>
                                    </label>
                                </div>
                                {erreurs.length > 0 && (
                                    <div className="error-msg">
                                        <ul style={{ margin: 0, paddingLeft: 18 }}>{erreurs.map((e) => <li key={e}>{e}</li>)}</ul>
                                    </div>
                                )}
                                <div className="btn-row">
                                    <button type="submit" className="btn primary" disabled={envoi}>{envoi ? 'Création…' : 'Créer le compte'}</button>
                                    <button type="button" className="btn" disabled={envoi} onClick={() => { setOuvert(false); setErreurs([]); }}>Annuler</button>
                                </div>
                            </form>
                        )}

                        {chargement && <div className="empty">Chargement…</div>}
                        {erreurChargement && <div className="error-msg">{erreurChargement}</div>}

                        {!chargement && !erreurChargement && (
                            <>
                                <table className="statique">
                                    <thead>
                                    <tr><th>Agent</th><th>Téléphone</th><th>Créé le</th><th>Dossiers pris</th><th>Statut</th><th></th></tr>
                                    </thead>
                                    <tbody>
                                    {agents.map((a) => (
                                        <tr key={a.id}>
                                            <td>
                                                {a.prenom} {a.nom}
                                                <div className="ref">{a.email}</div>
                                            </td>
                                            <td>{a.telephone ?? '—'}</td>
                                            <td>{formaterJour(a.dateCreation)}</td>
                                            <td>{a._count.demandesPrises}</td>
                                            <td><span className={`badge ${a.actif ? 'validee' : 'gris'}`}>{a.actif ? 'Actif' : 'Désactivé'}</span></td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className={`btn petit ${a.actif ? 'danger' : ''}`}
                                                    disabled={enCours === a.id}
                                                    onClick={() => changerStatut(a)}
                                                >
                                                    {a.actif ? 'Désactiver' : 'Réactiver'}
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                                {agents.length === 0 && <div className="empty">Aucun agent pour le moment.</div>}
                            </>
                        )}
                    </div>
                </main>
            </div>
            {toast && <div className="toast">{toast}</div>}
        </div>
    );
}