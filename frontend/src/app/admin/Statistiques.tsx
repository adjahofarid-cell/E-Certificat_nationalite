'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { CLASSE_STATUT, LIBELLE_STATUT } from '@/lib/agent';
import { StatutDemande } from '@/lib/demande';

type Stats = {
    total: number;
    parStatut: Partial<Record<StatutDemande, number>>;
    traitees: number;
    tauxRejet: number | null;
    delais: { attente: number | null; decision: number | null; total: number | null };
    certificats: { emis: number; revoques: number };
    agents: { id: string; prenom: string; nom: string; actif: boolean; pris: number; enCours: number; traites: number }[];
};

const ORDRE: StatutDemande[] = [
    'BROUILLON', 'EN_ATTENTE_PAIEMENT', 'EN_TRAITEMENT', 'VALIDEE', 'DOCUMENT_GENERE', 'REJETEE', 'ANNULEE', 'EXPIREE',
];

function duree(secondes: number | null) {
    if (secondes === null) return '—';
    const min = Math.round(secondes / 60);
    if (min < 1) return '< 1 min';
    if (min < 60) return `${min} min`;
    const h = Math.floor(min / 60);
    if (h < 48) return `${h} h ${String(min % 60).padStart(2, '0')}`;
    return `${Math.round(h / 24)} j`;
}

export default function Statistiques() {
    const [s, setS] = useState<Stats | null>(null);
    const [erreur, setErreur] = useState('');
    const [version, setVersion] = useState(0);

    useEffect(() => {
        let actif = true;
        api<Stats>('/admin/statistiques')
            .then((d) => { if (actif) { setS(d); setErreur(''); } })
            .catch((e) => { if (actif) setErreur(e instanceof Error ? e.message : 'Chargement impossible.'); });
        return () => { actif = false; };
    }, [version]);

    if (erreur) return <div className="content"><div className="error-msg">{erreur}</div></div>;
    if (!s) return <div className="content"><div className="empty">Chargement…</div></div>;

    const max = Math.max(1, ...ORDRE.map((k) => s.parStatut[k] ?? 0));

    return (
        <div className="content">
            <div className="barre">
                <p className="hint" style={{ margin: 0 }}>
                    Taux de rejet : dossiers rejetés sur l’ensemble des dossiers décidés. Délais : moyennes sur les dossiers concernés.
                </p>
                <button type="button" className="btn" onClick={() => setVersion((v) => v + 1)}>Actualiser</button>
            </div>

            <div className="kpis">
                <div className="kpi"><div className="n">{s.total}</div><div className="l">Demandes</div></div>
                <div className="kpi"><div className="n">{s.traitees}</div><div className="l">Dossiers traités</div></div>
                <div className="kpi"><div className="n">{s.tauxRejet === null ? '—' : `${s.tauxRejet} %`}</div><div className="l">Taux de rejet</div></div>
                <div className="kpi">
                    <div className="n">{s.certificats.emis}</div>
                    <div className="l">Certificats émis</div>
                    <div className="l sous">dont {s.certificats.revoques} révoqué(s)</div>
                </div>
            </div>
            <div className="kpis">
                <div className="kpi"><div className="n">{duree(s.delais.attente)}</div><div className="l">Attente avant prise en charge</div></div>
                <div className="kpi"><div className="n">{duree(s.delais.decision)}</div><div className="l">Durée moyenne de décision</div></div>
                <div className="kpi"><div className="n">{duree(s.delais.total)}</div><div className="l">Dépôt → certificat signé</div></div>
            </div>

            <div className="card" style={{ marginBottom: 18 }}>
                <h2>Demandes par statut</h2>
                {ORDRE.map((k) => {
                    const v = s.parStatut[k] ?? 0;
                    return (
                        <div className="bar-ligne" key={k}>
                            <span>{LIBELLE_STATUT[k]}</span>
                            <div className="bar-piste"><div className={`bar-fill ${CLASSE_STATUT[k]}`} style={{ width: `${(v / max) * 100}%` }} /></div>
                            <span className="bar-val">{v}</span>
                        </div>
                    );
                })}
            </div>

            <div className="card">
                <h2>Activité des agents</h2>
                <table className="statique">
                    <thead><tr><th>Agent</th><th>Dossiers pris</th><th>En cours</th><th>Traités</th></tr></thead>
                    <tbody>
                    {s.agents.map((a) => (
                        <tr key={a.id}>
                            <td>{a.prenom} {a.nom}{!a.actif && <span className="ref"> (désactivé)</span>}</td>
                            <td>{a.pris}</td>
                            <td>{a.enCours}</td>
                            <td>{a.traites}</td>
                        </tr>
                    ))}
                    </tbody>
                </table>
                {s.agents.length === 0 && <div className="empty">Aucun agent.</div>}
            </div>
        </div>
    );
}