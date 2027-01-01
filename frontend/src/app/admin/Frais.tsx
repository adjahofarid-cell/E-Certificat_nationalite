'use client';

import { useEffect, useState } from 'react';
import { api, ErreurApi } from '@/lib/api';

export default function Frais() {
    const [courant, setCourant] = useState<number | null>(null);
    const [saisie, setSaisie] = useState('');
    const [erreurs, setErreurs] = useState<string[]>([]);
    const [message, setMessage] = useState('');
    const [envoi, setEnvoi] = useState(false);

    useEffect(() => {
        api<{ montant: number }>('/parametres/frais')
            .then((f) => { setCourant(f.montant); setSaisie(String(f.montant)); })
            .catch(() => setErreurs(['Chargement impossible.']));
    }, []);

    async function enregistrer(e: React.FormEvent) {
        e.preventDefault();
        setErreurs([]);
        setMessage('');
        const montant = Number(saisie);
        if (!Number.isInteger(montant) || montant < 100) {
            setErreurs(['Saisissez un montant entier d’au moins 100 XAF.']);
            return;
        }
        if (montant === courant) { setMessage('Le montant est déjà celui-ci.'); return; }
        if (!window.confirm(`Passer les frais de ${courant?.toLocaleString('fr-FR')} à ${montant.toLocaleString('fr-FR')} XAF ?`)) return;
        setEnvoi(true);
        try {
            const r = await api<{ montant: number }>('/admin/frais', { method: 'PUT', body: JSON.stringify({ montant }) });
            setCourant(r.montant);
            setMessage('Montant enregistré. Il s’applique aux prochains paiements.');
        } catch (err) {
            setErreurs(err instanceof ErreurApi ? err.messages : ['Une erreur est survenue.']);
        } finally {
            setEnvoi(false);
        }
    }

    return (
        <div className="content">
            <form className="card" onSubmit={enregistrer} style={{ maxWidth: 520 }}>
                <h2>Frais de dossier</h2>
                <div className="kv-row">
                    <span className="l">Montant actuel</span>
                    <strong>{courant === null ? '…' : `${courant.toLocaleString('fr-FR')} XAF`}</strong>
                </div>
                <label className="champ" style={{ display: 'block', marginTop: 14 }}>
                    <span>Nouveau montant (XAF)</span>
                    <input type="number" min={100} step={1} value={saisie} onChange={(e) => setSaisie(e.target.value)} />
                </label>
                <p className="hint">
                    Le nouveau montant s’applique aux paiements à venir. Les paiements déjà enregistrés
                    conservent le montant payé. Le changement est inscrit dans le journal d’audit.
                </p>
                {erreurs.length > 0 && <div className="error-msg">{erreurs.join(' ')}</div>}
                {message && <div className="note-info" style={{ marginTop: 12 }}>{message}</div>}
                <div className="btn-row">
                    <button type="submit" className="btn primary" disabled={envoi || courant === null}>
                        {envoi ? 'Enregistrement…' : 'Enregistrer'}
                    </button>
                </div>
            </form>
        </div>
    );
}