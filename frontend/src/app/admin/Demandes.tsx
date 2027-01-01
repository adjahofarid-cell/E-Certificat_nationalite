'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { CLASSE_STATUT, LIBELLE_MODE, LIBELLE_STATUT, formaterJour, formaterJourHeure } from '@/lib/agent';
import { ModePaiement, StatutDemande } from '@/lib/demande';

type Ligne = {
    id: string;
    numeroDossier: string | null;
    statut: StatutDemande;
    dateCreation: string;
    dateSoumission: string | null;
    citoyen: { nom: string; prenom: string };
    agent: { id: string; nom: string; prenom: string } | null;
    document: { statut: string } | null;
};

type Detail = {
    id: string;
    numeroDossier: string | null;
    statut: StatutDemande;
    dateCreation: string;
    dateSoumission: string | null;
    datePriseEnCharge: string | null;
    dateDecision: string | null;
    citoyen: { nom: string; prenom: string; email: string; telephone: string | null };
    agent: { id: string; nom: string; prenom: string } | null;
    motifRejet: { libelle: string } | null;
    paiements: { reference: string; mode: ModePaiement; montant: string; devise: string; statut: string; datePaiement: string }[];
    _count: { pieces: number };
    document: {
        statut: 'PROJET_GENERE' | 'SIGNE_ENREGISTRE' | 'REVOQUE';
        identifiantPublic: string;
        hashSigne: string | null;
        dateEnregistrementSigne: string | null;
        dateRevocation: string | null;
        motifRevocation: string | null;
    } | null;
};

type AgentOption = { id: string; prenom: string; nom: string };

export default function Demandes({ agents }: { agents: AgentOption[] }) {
    const [lignes, setLignes] = useState<Ligne[]>([]);
    const [chargement, setChargement] = useState(true);
    const [erreur, setErreur] = useState('');
    const [recherche, setRecherche] = useState('');
    const [filtre, setFiltre] = useState('');
    const [version, setVersion] = useState(0);
    const [detail, setDetail] = useState<Detail | null>(null);
    const [cible, setCible] = useState('');
    const [motif, setMotif] = useState('');
    const [erreurAction, setErreurAction] = useState('');
    const [enCours, setEnCours] = useState(false);
    const [toast, setToast] = useState('');

    useEffect(() => {
        let actif = true;
        api<Ligne[]>('/admin/demandes')
            .then((l) => { if (actif) { setLignes(l); setErreur(''); } })
            .catch((e) => { if (actif) setErreur(e instanceof Error ? e.message : 'Chargement impossible.'); })
            .finally(() => { if (actif) setChargement(false); });
        return () => { actif = false; };
    }, [version]);

    function notifier(message: string) {
        setToast(message);
        setTimeout(() => setToast(''), 2800);
    }

    async function ouvrir(id: string) {
        setErreurAction('');
        setCible('');
        setMotif('');
        try {
            setDetail(await api<Detail>(`/admin/demandes/${id}`));
        } catch (e) {
            notifier(e instanceof Error ? e.message : 'Ouverture impossible.');
        }
    }

    async function agir(chemin: 'reattribuer' | 'revoquer', corps: object, succes: string) {
        if (!detail) return;
        setEnCours(true);
        setErreurAction('');
        try {
            setDetail(await api<Detail>(`/admin/demandes/${detail.id}/${chemin}`, { method: 'POST', body: JSON.stringify(corps) }));
            setCible('');
            setMotif('');
            setVersion((v) => v + 1);
            notifier(succes);
        } catch (e) {
            setErreurAction(e instanceof Error ? e.message : 'Action impossible.');
        } finally {
            setEnCours(false);
        }
    }

    function revoquer() {
        if (motif.trim().length < 5) { setErreurAction('Indiquez un motif d’au moins 5 caractères.'); return; }
        if (!window.confirm('Révoquer ce certificat ? Il apparaîtra comme révoqué sur la page de vérification publique. Cette action ne peut pas être annulée depuis l’application.')) return;
        agir('revoquer', { motif }, 'Certificat révoqué.');
    }

    const q = recherche.trim().toLowerCase();
    const visibles = lignes.filter((l) => {
        const texte = `${l.citoyen.prenom} ${l.citoyen.nom} ${l.numeroDossier ?? ''}`.toLowerCase();
        return (!q || texte.includes(q)) && (!filtre || l.statut === filtre);
    });

    const reattribuable = detail && (detail.statut === 'EN_TRAITEMENT' || detail.statut === 'VALIDEE');
    const revocable = detail?.document?.statut === 'SIGNE_ENREGISTRE';
    const autres = agents.filter((a) => a.id !== detail?.agent?.id);

    return (
        <div className="content">
            <div className="toolbar">
                <input type="text" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher un citoyen ou un numéro de dossier" />
                <select value={filtre} onChange={(e) => setFiltre(e.target.value)}>
                    <option value="">Tous les statuts</option>
                    {(Object.keys(LIBELLE_STATUT) as StatutDemande[]).map((k) => <option key={k} value={k}>{LIBELLE_STATUT[k]}</option>)}
                </select>
                <button type="button" className="btn" onClick={() => setVersion((v) => v + 1)}>Actualiser</button>
            </div>

            {chargement && <div className="empty">Chargement…</div>}
            {erreur && <div className="error-msg">{erreur}</div>}

            {!chargement && !erreur && (
                <>
                    <table>
                        <thead><tr><th>Citoyen</th><th>Déposée le</th><th>Statut</th><th>Agent</th><th></th></tr></thead>
                        <tbody>
                        {visibles.map((l) => (
                            <tr key={l.id} onClick={() => ouvrir(l.id)}>
                                <td>
                                    {l.citoyen.prenom} {l.citoyen.nom}
                                    <div className="ref mono">{l.numeroDossier ?? 'Brouillon'}</div>
                                </td>
                                <td>{formaterJour(l.dateSoumission ?? l.dateCreation)}</td>
                                <td>
                                    <span className={`badge ${CLASSE_STATUT[l.statut]}`}>{LIBELLE_STATUT[l.statut]}</span>
                                    {l.document?.statut === 'REVOQUE' && <span className="badge rejetee" style={{ marginLeft: 6 }}>Révoqué</span>}
                                </td>
                                <td>{l.agent ? `${l.agent.prenom} ${l.agent.nom}` : '—'}</td>
                                <td><span className="link-action">Détail →</span></td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                    {visibles.length === 0 && <div className="empty">Aucune demande ne correspond.</div>}
                </>
            )}

            {detail && (
                <div className="volet-fond" onClick={(e) => { if (e.target === e.currentTarget) setDetail(null); }}>
                    <aside className="volet" role="dialog" aria-modal="true" aria-label="Détail de la demande">
                        <div className="panel-head">
                            <div>
                                <h2>{detail.citoyen.prenom} {detail.citoyen.nom}</h2>
                                <div className="ref mono">{detail.numeroDossier ?? 'Brouillon'}</div>
                            </div>
                            <button type="button" className="panel-close" aria-label="Fermer" onClick={() => setDetail(null)}>✕</button>
                        </div>
                        <span className={`badge ${CLASSE_STATUT[detail.statut]}`}>{LIBELLE_STATUT[detail.statut]}</span>

                        <dl className="infos bloc">
                            <div><dt>E-mail</dt><dd>{detail.citoyen.email}</dd></div>
                            <div><dt>Téléphone</dt><dd>{detail.citoyen.telephone ?? '—'}</dd></div>
                            <div><dt>Créée le</dt><dd>{formaterJourHeure(detail.dateCreation)}</dd></div>
                            <div><dt>Soumise le</dt><dd>{formaterJourHeure(detail.dateSoumission)}</dd></div>
                            <div><dt>Pièces jointes</dt><dd>{detail._count.pieces}</dd></div>
                            <div><dt>Agent</dt><dd>{detail.agent ? `${detail.agent.prenom} ${detail.agent.nom}` : '—'}</dd></div>
                            <div><dt>Prise en charge</dt><dd>{formaterJourHeure(detail.datePriseEnCharge)}</dd></div>
                            <div><dt>Décision</dt><dd>{formaterJourHeure(detail.dateDecision)}</dd></div>
                            {detail.motifRejet && <div><dt>Motif de rejet</dt><dd>{detail.motifRejet.libelle}</dd></div>}
                        </dl>

                        <div className="section-label">Paiements (simulés)</div>
                        {detail.paiements.length === 0 && <p className="hint" style={{ margin: 0 }}>Aucune tentative.</p>}
                        {detail.paiements.map((p) => (
                            <div className="kv-row" key={p.reference}>
                                <span><span className="mono">{p.reference}</span> · {LIBELLE_MODE[p.mode]}</span>
                                <span>{Number(p.montant).toLocaleString('fr-FR')} {p.devise} · {p.statut === 'SUCCES' ? 'Réussi' : p.statut === 'ECHEC' ? 'Échec' : 'En attente'}</span>
                            </div>
                        ))}

                        {detail.document && detail.document.statut !== 'PROJET_GENERE' && (
                            <>
                                <div className="section-label">Certificat</div>
                                <dl className="infos">
                                    <div><dt>Statut</dt><dd>{detail.document.statut === 'REVOQUE' ? 'Révoqué' : 'Valide'}</dd></div>
                                    <div><dt>Identifiant public</dt><dd className="mono">{detail.document.identifiantPublic}</dd></div>
                                    <div><dt>Enregistré le</dt><dd>{formaterJourHeure(detail.document.dateEnregistrementSigne)}</dd></div>
                                    <div><dt>SHA-256</dt><dd className="mono" style={{ wordBreak: 'break-all' }}>{detail.document.hashSigne}</dd></div>
                                    {detail.document.statut === 'REVOQUE' && (
                                        <>
                                            <div><dt>Révoqué le</dt><dd>{formaterJourHeure(detail.document.dateRevocation)}</dd></div>
                                            <div><dt>Motif (interne)</dt><dd>{detail.document.motifRevocation}</dd></div>
                                        </>
                                    )}
                                </dl>
                            </>
                        )}

                        {erreurAction && <div className="error-msg">{erreurAction}</div>}

                        {reattribuable && (
                            <div className="bloc">
                                <div className="section-label" style={{ marginTop: 0 }}>Réattribuer le dossier</div>
                                <select className="select" value={cible} onChange={(e) => setCible(e.target.value)}>
                                    <option value="">Choisir un agent actif</option>
                                    {autres.map((a) => <option key={a.id} value={a.id}>{a.prenom} {a.nom}</option>)}
                                </select>
                                <div className="btn-row">
                                    <button type="button" className="btn primary" disabled={!cible || enCours} onClick={() => agir('reattribuer', { agentId: cible }, 'Dossier réattribué.')}>
                                        Réattribuer
                                    </button>
                                    {detail.statut === 'EN_TRAITEMENT' && detail.agent && (
                                        <button type="button" className="btn" disabled={enCours} onClick={() => agir('reattribuer', {}, 'Dossier remis dans la liste commune.')}>
                                            Remettre dans la liste commune
                                        </button>
                                    )}
                                </div>
                                <p className="hint">L’agent précédent perd immédiatement la main sur ce dossier.</p>
                            </div>
                        )}

                        {revocable && (
                            <div className="bloc">
                                <div className="section-label" style={{ marginTop: 0 }}>Révoquer le certificat</div>
                                <textarea value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Motif de révocation (interne, non affiché publiquement)" />
                                <div className="btn-row">
                                    <button type="button" className="btn danger" disabled={enCours} onClick={revoquer}>Révoquer ce certificat</button>
                                </div>
                            </div>
                        )}
                    </aside>
                </div>
            )}
            {toast && <div className="toast">{toast}</div>}
        </div>
    );
}