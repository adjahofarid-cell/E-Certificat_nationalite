'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, Utilisateur } from '@/lib/api';
import { cheminSelonRole, deconnecter, lireUtilisateur } from '@/lib/session';
import { CLASSE_STATUT, LIBELLE_STATUT, LigneFile, formaterJour } from '@/lib/agent';
import './agent.css';

type Vue = 'A_TRAITER' | 'MES_DOSSIERS' | 'TOUS';

const TITRES: Record<Vue, string> = {
    A_TRAITER: 'Demandes à traiter',
    MES_DOSSIERS: 'Mes dossiers',
    TOUS: 'Tous les dossiers',
};

const VIDES: Record<Vue, string> = {
    A_TRAITER: 'Aucune demande à traiter pour le moment.',
    MES_DOSSIERS: 'Vous ne traitez aucun dossier pour le moment.',
    TOUS: 'Aucune demande payée pour le moment.',
};

export default function EspaceAgent() {
    const router = useRouter();
    const [utilisateur, setUtilisateur] = useState<Utilisateur | null>(null);
    const [lignes, setLignes] = useState<LigneFile[]>([]);
    const [chargement, setChargement] = useState(true);
    const [erreur, setErreur] = useState('');
    const [vue, setVue] = useState<Vue>('A_TRAITER');
    const [recherche, setRecherche] = useState('');
    const [filtreStatut, setFiltreStatut] = useState('');

    useEffect(() => {
        const u = lireUtilisateur();
        if (!u) router.replace('/connexion');
        else if (u.role !== 'AGENT') router.replace(cheminSelonRole(u.role));
        else setUtilisateur(u);
    }, [router]);

    // La liste est commune à tous les agents : on la recharge régulièrement.
    useEffect(() => {
        if (!utilisateur) return;
        let actif = true;
        const charger = () =>
            api<LigneFile[]>('/agent/demandes')
                .then((l) => { if (actif) { setLignes(l); setErreur(''); } })
                .catch((e) => { if (actif) setErreur(e instanceof Error ? e.message : 'Chargement impossible.'); })
                .finally(() => { if (actif) setChargement(false); });
        charger();
        const minuteur = setInterval(charger, 15000);
        return () => { actif = false; clearInterval(minuteur); };
    }, [utilisateur]);

    if (!utilisateur) return null;

    const aTraiter = (l: LigneFile) => l.statut === 'EN_TRAITEMENT' && !l.agent;
    const miens = (l: LigneFile) => l.agent?.id === utilisateur.id;

    const base =
        vue === 'A_TRAITER'
            ? lignes.filter(aTraiter).sort((a, b) => (a.dateSoumission ?? '').localeCompare(b.dateSoumission ?? ''))
            : vue === 'MES_DOSSIERS' ? lignes.filter(miens) : lignes;

    const q = recherche.trim().toLowerCase();
    const visibles = base.filter((l) => {
        const texte = `${l.citoyen.prenom} ${l.citoyen.nom} ${l.numeroDossier ?? ''}`.toLowerCase();
        if (q && !texte.includes(q)) return false;
        if (filtreStatut && vue !== 'A_TRAITER' && l.statut !== filtreStatut) return false;
        return true;
    });

    const nbATraiter = lignes.filter(aTraiter).length;
    const nbMiens = lignes.filter(miens).length;
    const nbMiensEnCours = lignes.filter((l) => miens(l) && (l.statut === 'EN_TRAITEMENT' || l.statut === 'VALIDEE')).length;
    const nb = (s: LigneFile['statut']) => lignes.filter((l) => l.statut === s).length;
    const initiales = `${utilisateur.prenom.charAt(0)}${utilisateur.nom.charAt(0)}`;

    return (
        <div className="agent">
            <div className="app">
                <aside className="sidebar">
                    <div className="brand">
                        <div className="brand-mark"></div>
                        <div>
                            <div className="brand-name">E-ADMIN</div>
                            <div className="brand-sub">Espace agent</div>
                        </div>
                    </div>
                    <button type="button" className={`nav-item ${vue === 'A_TRAITER' ? 'active' : ''}`} onClick={() => setVue('A_TRAITER')}>
                        À traiter <span className="count">{nbATraiter}</span>
                    </button>
                    <button type="button" className={`nav-item ${vue === 'MES_DOSSIERS' ? 'active' : ''}`} onClick={() => setVue('MES_DOSSIERS')}>
                        Mes dossiers <span className="count">{nbMiens}</span>
                    </button>
                    <button type="button" className={`nav-item ${vue === 'TOUS' ? 'active' : ''}`} onClick={() => setVue('TOUS')}>
                        Tous les dossiers <span className="count">{lignes.length}</span>
                    </button>
                    <div className="sidebar-footer">
                        <button type="button" className="nav-item" onClick={() => { deconnecter(); router.push('/connexion'); }}>
                            Déconnexion
                        </button>
                    </div>
                </aside>

                <main className="main">
                    <div className="topbar">
                        <h1>{TITRES[vue]}</h1>
                        <div className="agent-chip">
                            <div className="avatar">{initiales}</div>
                            <span>{utilisateur.prenom} {utilisateur.nom}</span>
                        </div>
                    </div>

                    <div className="content">
                        <div className="kpis">
                            <div className="kpi"><div className="n">{nbATraiter}</div><div className="l">À traiter</div></div>
                            <div className="kpi"><div className="n">{nbMiensEnCours}</div><div className="l">Mes dossiers en cours</div></div>
                            <div className="kpi"><div className="n">{nb('VALIDEE')}</div><div className="l">Validées</div></div>
                            <div className="kpi"><div className="n">{nb('REJETEE')}</div><div className="l">Rejetées</div></div>
                        </div>

                        {vue === 'A_TRAITER' && (
                            <p className="hint" style={{ margin: '0 0 14px' }}>
                                Liste commune à tous les agents, les plus anciennes d’abord. Un dossier la quitte dès
                                qu’un agent s’en occupe.
                            </p>
                        )}

                        <div className="toolbar">
                            <input
                                type="text"
                                value={recherche}
                                onChange={(e) => setRecherche(e.target.value)}
                                placeholder="Rechercher un citoyen ou un numéro de dossier"
                            />
                            {vue !== 'A_TRAITER' && (
                                <select value={filtreStatut} onChange={(e) => setFiltreStatut(e.target.value)}>
                                    <option value="">Tous les statuts</option>
                                    <option value="EN_TRAITEMENT">En traitement</option>
                                    <option value="VALIDEE">Validée</option>
                                    <option value="REJETEE">Rejetée</option>
                                    <option value="DOCUMENT_GENERE">Certificat signé</option>
                                </select>
                            )}
                        </div>

                        {chargement && <div className="empty">Chargement…</div>}
                        {erreur && <div className="error-msg">{erreur}</div>}

                        {!chargement && !erreur && (
                            <>
                                <table>
                                    <thead>
                                    <tr>
                                        <th>Citoyen</th>
                                        <th>Déposée le</th>
                                        <th>Statut</th>
                                        {vue !== 'A_TRAITER' && <th>Agent</th>}
                                        <th></th>
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {visibles.map((l) => (
                                        <tr key={l.id} onClick={() => router.push(`/agent/demandes/${l.id}`)}>
                                            <td>
                                                {l.citoyen.prenom} {l.citoyen.nom}
                                                <div className="ref mono">{l.numeroDossier}</div>
                                            </td>
                                            <td>{formaterJour(l.dateSoumission)}</td>
                                            <td><span className={`badge ${CLASSE_STATUT[l.statut]}`}>{LIBELLE_STATUT[l.statut]}</span></td>
                                            {vue !== 'A_TRAITER' && <td>{l.agent ? `${l.agent.prenom} ${l.agent.nom}` : '—'}</td>}
                                            <td><span className="link-action">Voir le détail →</span></td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                                {visibles.length === 0 && (
                                    <div className="empty">{base.length === 0 ? VIDES[vue] : 'Aucune demande ne correspond à cette recherche.'}</div>
                                )}
                            </>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}