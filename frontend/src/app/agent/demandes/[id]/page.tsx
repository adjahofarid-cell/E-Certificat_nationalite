'use client';

import { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api, enregistrerFichier, telecharger, Utilisateur } from '@/lib/api';
import { cheminSelonRole, lireUtilisateur } from '@/lib/session';
import { PIECES, TypePiece, etapesSuivi } from '@/lib/demande';
import {
    CLASSE_STATUT, DetailDemande, LIBELLE_MODE, LIBELLE_STATUT, Motif,
    formaterDate, formaterJour, formaterJourHeure,
} from '@/lib/agent';
import '../../agent.css';

function Info({ l, v }: { l: string; v: string }) {
    return (
        <div className="item">
            <div className="l">{l}</div>
            <div className="v">{v}</div>
        </div>
    );
}

export default function DetailDemandePage() {
    return (
        <Suspense fallback={<p>Chargement…</p>}>
            <DetailDemande_ />
        </Suspense>
    );
}

function DetailDemande_() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const [utilisateur, setUtilisateur] = useState<Utilisateur | null>(null);
    const [detail, setDetail] = useState<DetailDemande | null>(null);
    const [motifs, setMotifs] = useState<Motif[]>([]);
    const [chargement, setChargement] = useState(true);
    const [erreurChargement, setErreurChargement] = useState('');
    const [motifId, setMotifId] = useState('');
    const [erreurAction, setErreurAction] = useState('');
    const [enCours, setEnCours] = useState(false);
    const [toast, setToast] = useState('');

    useEffect(() => {
        const u = lireUtilisateur();
        if (!u) router.replace('/connexion');
        else if (u.role !== 'AGENT') router.replace(cheminSelonRole(u.role));
        else setUtilisateur(u);
    }, [router]);

    useEffect(() => {
        if (!utilisateur) return;
        Promise.all([api<DetailDemande>(`/agent/demandes/${id}`), api<Motif[]>('/agent/motifs')])
            .then(([d, m]) => { setDetail(d); setMotifs(m); })
            .catch((e) => setErreurChargement(e instanceof Error ? e.message : 'Chargement impossible.'))
            .finally(() => setChargement(false));
    }, [utilisateur, id]);

    function notifier(message: string) {
        setToast(message);
        setTimeout(() => setToast(''), 2800);
    }

    // Toute action passe par ici : un seul endroit pour les erreurs et le rechargement.
    async function executer(travail: () => Promise<DetailDemande>, succes: string) {
        setEnCours(true);
        setErreurAction('');
        try {
            setDetail(await travail());
            setMotifId('');
            notifier(succes);
        } catch (e) {
            setErreurAction(e instanceof Error ? e.message : 'Action impossible.');
            // Un autre agent a pu agir entre-temps : on recharge l'état réel du dossier.
            try { setDetail(await api<DetailDemande>(`/agent/demandes/${id}`)); } catch { /* ignoré */ }
        } finally {
            setEnCours(false);
        }
    }

    function prendre() {
        executer(
            () => api<DetailDemande>(`/agent/demandes/${id}/prendre`, { method: 'POST' }),
            'Dossier pris en charge : il a quitté la liste commune.',
        );
    }

    function valider() {
        executer(
            () => api<DetailDemande>(`/agent/demandes/${id}/valider`, { method: 'POST' }),
            'Demande validée.',
        );
    }

    function rejeter() {
        if (!motifId) {
            setErreurAction('Choisissez un motif pour rejeter la demande.');
            return;
        }
        executer(
            () => api<DetailDemande>(`/agent/demandes/${id}/rejeter`, { method: 'POST', body: JSON.stringify({ motifId }) }),
            'Demande rejetée : le motif est visible par le citoyen.',
        );
    }

    function genererProjet() {
        executer(
            () => api<DetailDemande>(`/agent/demandes/${id}/projet`, { method: 'POST' }),
            'Projet de certificat généré.',
        );
    }

    async function telechargerProjet() {
        try {
            enregistrerFichier(
                await telecharger(`/agent/demandes/${id}/projet`),
                `projet-${detail?.numeroDossier ?? 'certificat'}.pdf`,
            );
        } catch (e) {
            notifier(e instanceof Error ? e.message : 'Téléchargement impossible.');
        }
    }

    function envoyerSigne(f: File | undefined) {
        if (!f) return;
        if (f.type !== 'application/pdf') { setErreurAction('Le document signé doit être un PDF.'); return; }
        if (f.size > 10 * 1024 * 1024) { setErreurAction('Fichier trop volumineux : 10 Mo maximum.'); return; }
        const corps = new FormData();
        corps.append('fichier', f);
        executer(
            () => api<DetailDemande>(`/agent/demandes/${id}/document-signe`, { method: 'PUT', body: corps }),
            'Certificat signé enregistré.',
        );
    }

    async function voirPiece(type: TypePiece) {
        // La fenêtre est ouverte tout de suite, pendant le clic : sinon le navigateur la bloque.
        const fenetre = window.open('', '_blank');
        try {
            const blob = await telecharger(`/agent/demandes/${id}/pieces/${type}`);
            const url = URL.createObjectURL(blob);
            if (fenetre) fenetre.location.href = url;
            else notifier('Autorisez les fenêtres pop-up pour afficher la pièce.');
            setTimeout(() => URL.revokeObjectURL(url), 60_000);
        } catch (e) {
            fenetre?.close();
            notifier(e instanceof Error ? e.message : 'Ouverture impossible.');
        }
    }

    if (!utilisateur) return null;

    const d = detail;
    const miens = d?.agent?.id === utilisateur.id;
    const libre = d?.statut === 'EN_TRAITEMENT' && !d.agent;
    const enTraitement = d?.statut === 'EN_TRAITEMENT';
    const paiement = d?.paiements[0];
    const initiales = `${utilisateur.prenom.charAt(0)}${utilisateur.nom.charAt(0)}`;

    return (
        <div className="agent">
            <div className="topbar">
                <Link className="back-link" href="/agent">← Retour aux demandes</Link>
                <div className="agent-chip">
                    <div className="avatar">{initiales}</div>
                    <span>{utilisateur.prenom} {utilisateur.nom}</span>
                </div>
            </div>

            {chargement && <div className="empty">Chargement…</div>}
            {erreurChargement && <div className="error-msg" style={{ margin: 28 }}>{erreurChargement}</div>}

            {d && (
                <>
                    <div className="header">
                        <div>
                            <h1>{d.citoyen.prenom} {d.citoyen.nom}</h1>
                            <div className="ref mono">{d.numeroDossier} · déposée le {formaterJour(d.dateSoumission)}</div>
                        </div>
                        <span className={`badge ${CLASSE_STATUT[d.statut]}`}>{LIBELLE_STATUT[d.statut]}</span>
                    </div>

                    <div className="layout">
                        <div className="main-col">
                            <div className="card">
                                <h2>Informations du citoyen</h2>
                                <div className="info-grid">
                                    <Info l="Nom complet" v={`${d.citoyen.prenom} ${d.citoyen.nom}`} />
                                    <Info l="Adresse e-mail" v={d.citoyen.email} />
                                    <Info l="Téléphone" v={d.citoyen.telephone ?? '—'} />
                                    <Info l="Compte créé le" v={formaterJour(d.citoyen.dateCreation)} />
                                </div>
                            </div>

                            <div className="card">
                                <h2>Informations saisies dans la demande</h2>
                                <div className="info-grid">
                                    <Info l="Date de naissance" v={formaterDate(d.dateNaissance)} />
                                    <Info l="Lieu de naissance" v={d.lieuNaissance ?? '—'} />
                                    <Info l="Nom et prénom du père" v={d.nomPere ?? '—'} />
                                    <Info l="Nom et prénom de la mère" v={d.nomMere ?? '—'} />
                                    <Info l="Adresse de résidence" v={d.adresse ?? '—'} />
                                </div>
                            </div>

                            <div className="card">
                                <h2>Pièces justificatives</h2>
                                {PIECES.map((p) => {
                                    const x = d.pieces.find((y) => y.type === p.type);
                                    const manquante = !x && p.obligatoire;
                                    return (
                                        <div className="piece-row" key={p.type}>
                                            <div className={`piece-ico ${manquante ? 'ko' : ''}`}>
                                                {!x ? '!' : x.typeMime === 'application/pdf' ? 'PDF' : 'IMG'}
                                            </div>
                                            <div className="grow">
                                                <div className="piece-name">{p.libelle}</div>
                                                <div className="piece-sub">
                                                    {x
                                                        ? `${x.nomFichier} · ${(x.taille / 1024 / 1024).toFixed(2)} Mo · ajouté le ${formaterJour(x.dateUpload)}`
                                                        : p.obligatoire ? 'Pièce obligatoire manquante' : 'Non fournie (facultative)'}
                                                </div>
                                            </div>
                                            {x && <button type="button" className="link-btn" onClick={() => voirPiece(p.type)}>Voir</button>}
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="card">
                                <h2>Historique du dossier</h2>
                                <ul className="timeline">
                                    {d.historique.map((e, i) => (
                                        <li key={i}>
                                            <span className="dot"></span>
                                            <div>
                                                <div className="tl-text">{e.libelle}</div>
                                                <div className="tl-date">{formaterJourHeure(e.date)}</div>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>

                        <div className="side-col">
                            {erreurAction && <div className="error-msg" style={{ marginTop: 0 }}>{erreurAction}</div>}

                            <div className="card">
                                <h2>Prise en charge</h2>
                                {libre && (
                                    <>
                                        <button type="button" className="btn primary block" disabled={enCours} onClick={prendre}>
                                            {enCours ? 'Un instant…' : 'S’occuper de cette demande'}
                                        </button>
                                        <p className="hint">
                                            Le dossier quittera la liste commune et vous sera attribué. Les autres agents
                                            ne pourront plus que le consulter.
                                        </p>
                                    </>
                                )}
                                {d.agent && (
                                    <>
                                        <div className="kv-row">
                                            <span className="l">Agent</span>
                                            <span>{d.agent.prenom} {d.agent.nom}{miens ? ' (vous)' : ''}</span>
                                        </div>
                                        <div className="kv-row">
                                            <span className="l">Depuis le</span>
                                            <span>{formaterJourHeure(d.datePriseEnCharge)}</span>
                                        </div>
                                        {!miens && <p className="hint">Dossier traité par un autre agent : consultation en lecture seule.</p>}
                                    </>
                                )}
                            </div>

                            <div className="card">
                                <h2>Avancement du dossier</h2>
                                <ul className="suivi">
                                    {etapesSuivi(d.statut).map((e) => (
                                        <li key={e.label} className={e.etat}>
                                            <span className="suivi-dot"></span>
                                            <span className="suivi-label">{e.label}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="card">
                                <h2>Paiement</h2>
                                {paiement ? (
                                    <>
                                        <div className="kv-row">
                                            <span className="l">Montant</span>
                                            <span>{Number(paiement.montant).toLocaleString('fr-FR')} {paiement.devise}</span>
                                        </div>
                                        <div className="kv-row"><span className="l">Mode</span><span>{LIBELLE_MODE[paiement.mode]}</span></div>
                                        <div className="kv-row"><span className="l">Référence</span><span className="mono">{paiement.reference}</span></div>
                                        <div className="kv-row"><span className="l">Statut</span><span className="badge validee">Confirmé</span></div>
                                        <p className="hint">Paiement simulé, sans valeur comptable.</p>
                                    </>
                                ) : (
                                    <p className="hint" style={{ marginTop: 0 }}>Aucun paiement confirmé.</p>
                                )}
                            </div>

                            <div className="card">
                                <h2>Décision sur la demande</h2>
                                {enTraitement && miens && (
                                    <>
                                        <select className="select" value={motifId} onChange={(e) => setMotifId(e.target.value)}>
                                            <option value="">Motif de rejet (obligatoire pour rejeter)</option>
                                            {motifs.map((m) => <option key={m.id} value={m.id}>{m.libelle}</option>)}
                                        </select>
                                        <div className="btn-row">
                                            <button type="button" className="btn primary" disabled={enCours} onClick={valider}>Valider</button>
                                            <button type="button" className="btn danger" disabled={enCours} onClick={rejeter}>Rejeter</button>
                                        </div>
                                    </>
                                )}
                                {libre && (
                                    <p className="hint" style={{ marginTop: 0 }}>
                                        Prenez le dossier en charge pour pouvoir le valider ou le rejeter.
                                    </p>
                                )}
                                {enTraitement && d.agent && !miens && (
                                    <p className="hint" style={{ marginTop: 0 }}>
                                        Seul {d.agent.prenom} {d.agent.nom}, qui traite ce dossier, peut décider.
                                    </p>
                                )}
                                {d.statut === 'REJETEE' && <div className="note-rejet">Demande rejetée. Motif : {d.motifRejet?.libelle}</div>}
                                {(d.statut === 'VALIDEE' || d.statut === 'DOCUMENT_GENERE') && (
                                    <p className="hint" style={{ marginTop: 0 }}>Demande validée le {formaterJourHeure(d.dateDecision)}.</p>
                                )}
                            </div>

                            <div className="card">
                                <h2>Certificat</h2>
                                {(enTraitement || d.statut === 'REJETEE') && (
                                    <p className="hint" style={{ marginTop: 0 }}>Disponible une fois la demande validée.</p>
                                )}
                                {d.statut === 'VALIDEE' && !miens && (
                                    <p className="hint" style={{ marginTop: 0 }}>Seul l’agent qui traite le dossier prépare le certificat.</p>
                                )}
                                {d.statut === 'VALIDEE' && miens && (
                                    <>
                                        <button type="button" className="btn primary block" disabled={enCours} onClick={genererProjet}>
                                            {d.document ? '1. Régénérer le projet à signer' : '1. Générer le projet à signer'}
                                        </button>
                                        {d.document && (
                                            <button type="button" className="btn block" style={{ marginTop: 8 }} disabled={enCours} onClick={telechargerProjet}>
                                                Télécharger le projet (PDF)
                                            </button>
                                        )}
                                        <label className={`btn block ${d.document && !enCours ? '' : 'inactif'}`} style={{ marginTop: 8 }}>
                                            2. Enregistrer le document signé (PDF)
                                            <input
                                                type="file"
                                                hidden
                                                accept="application/pdf,.pdf"
                                                disabled={!d.document || enCours}
                                                onChange={(e) => { envoyerSigne(e.target.files?.[0]); e.target.value = ''; }}
                                            />
                                        </label>
                                        <p className="hint">
                                            Générez le projet, téléchargez-le, faites-le signer par l’autorité compétente hors
                                            de l’application, puis enregistrez ici le PDF signé. Son empreinte SHA-256 est
                                            calculée à l’enregistrement.
                                        </p>
                                    </>
                                )}
                                {d.statut === 'DOCUMENT_GENERE' && d.document && (
                                    <dl className="infos">
                                        <div><dt>Identifiant public</dt><dd className="mono">{d.document.identifiantPublic}</dd></div>
                                        <div><dt>Enregistré le</dt><dd>{formaterJourHeure(d.document.dateEnregistrementSigne)}</dd></div>
                                        <div><dt>SHA-256</dt><dd className="mono" style={{ wordBreak: 'break-all' }}>{d.document.hashSigne}</dd></div>
                                    </dl>
                                )}
                            </div>
                        </div>
                    </div>
                </>
            )}

            {toast && <div className="toast">{toast}</div>}
        </div>
    );
}