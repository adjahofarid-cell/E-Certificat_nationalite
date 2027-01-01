'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { formaterJourHeure } from '@/lib/agent';

type Ligne = {
    id: string;
    date: string;
    action: string;
    acteurNom: string | null;
    acteurRole: string | null;
    dossier: string | null;
    detail: string | null;
};
type Page = { total: number; page: number; taille: number; lignes: Ligne[] };

const LIBELLES: Record<string, string> = {
    CONNEXION: 'Connexion',
    CONNEXION_ECHEC: 'Connexion refusée',
    PRISE_EN_CHARGE: 'Prise en charge',
    VALIDATION: 'Validation',
    REJET: 'Rejet',
    PROJET_GENERE: 'Projet généré',
    DOCUMENT_SIGNE: 'Document signé enregistré',
    AGENT_CREE: 'Agent créé',
    AGENT_DESACTIVE: 'Agent désactivé',
    AGENT_REACTIVE: 'Agent réactivé',
    DOSSIER_REATTRIBUE: 'Dossier réattribué',
    DOCUMENT_REVOQUE: 'Certificat révoqué',
    FRAIS_MODIFIES: 'Frais modifiés',
};

const CLASSES: Record<string, string> = {
    CONNEXION_ECHEC: 'rejetee',
    REJET: 'rejetee',
    VALIDATION: 'validee',
    DOCUMENT_SIGNE: 'sombre',
    AGENT_DESACTIVE: 'attente',
    DOCUMENT_REVOQUE: 'rejetee',
};

const ROLES: Record<string, string> = { CITOYEN: 'Citoyen', AGENT: 'Agent', ADMIN: 'Administrateur' };

export default function Journal() {
    const [action, setAction] = useState('');
    const [page, setPage] = useState(1);
    const [version, setVersion] = useState(0);
    const [data, setData] = useState<Page | null>(null);
    const [erreur, setErreur] = useState('');

    useEffect(() => {
        let actif = true;
        const q = new URLSearchParams({ page: String(page) });
        if (action) q.set('action', action);
        api<Page>(`/admin/journal?${q}`)
            .then((d) => { if (actif) { setData(d); setErreur(''); } })
            .catch((e) => { if (actif) setErreur(e instanceof Error ? e.message : 'Chargement impossible.'); });
        return () => { actif = false; };
    }, [action, page, version]);

    const pages = data ? Math.max(1, Math.ceil(data.total / data.taille)) : 1;

    return (
        <div className="content">
            <div className="barre">
                <p className="hint" style={{ margin: 0 }}>
                    Les actions sont conservées pendant toute la durée de la démonstration et ne peuvent être
                    ni modifiées ni supprimées depuis l’application.
                </p>
                <div style={{ display: 'flex', gap: 8 }}>
                    <select
                        className="select"
                        style={{ width: 220 }}
                        value={action}
                        onChange={(e) => { setAction(e.target.value); setPage(1); }}
                    >
                        <option value="">Toutes les actions</option>
                        {Object.entries(LIBELLES).map(([code, libelle]) => (
                            <option key={code} value={code}>{libelle}</option>
                        ))}
                    </select>
                    <button type="button" className="btn" onClick={() => setVersion((v) => v + 1)}>Actualiser</button>
                </div>
            </div>

            {erreur && <div className="error-msg">{erreur}</div>}
            {!data && !erreur && <div className="empty">Chargement…</div>}

            {data && (
                <>
                    <table className="statique">
                        <thead>
                        <tr><th>Date</th><th>Acteur</th><th>Action</th><th>Dossier</th><th>Détail</th></tr>
                        </thead>
                        <tbody>
                        {data.lignes.map((l) => (
                            <tr key={l.id}>
                                <td>{formaterJourHeure(l.date)}</td>
                                <td>
                                    {l.acteurNom ?? '—'}
                                    {l.acteurRole && <div className="ref">{ROLES[l.acteurRole] ?? l.acteurRole}</div>}
                                </td>
                                <td><span className={`badge ${CLASSES[l.action] ?? 'info'}`}>{LIBELLES[l.action] ?? l.action}</span></td>
                                <td className="mono">{l.dossier ?? '—'}</td>
                                <td className="detail-cell">{l.detail ?? ''}</td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                    {data.lignes.length === 0 && <div className="empty">Aucune entrée pour ce filtre.</div>}

                    <div className="pagination">
                        <button type="button" className="btn petit" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Précédent</button>
                        <span>Page {data.page} sur {pages} · {data.total} entrée(s)</span>
                        <button type="button" className="btn petit" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Suivant →</button>
                    </div>
                </>
            )}
        </div>
    );
}