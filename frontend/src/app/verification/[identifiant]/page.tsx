'use client';

import { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { formaterDate } from '@/lib/agent';
import './verification.css';

type Certificat = {
    titre: string;
    numeroDossier: string | null;
    prenom: string;
    nom: string;
    dateNaissance: string | null;
    lieuNaissance: string | null;
    nomPere: string | null;
    nomMere: string | null;
    adresse: string | null;
    dateEnregistrement: string | null;
    empreinte: string | null;
};

type Resultat =
    | { resultat: 'NON_TROUVE' }
    | { resultat: 'VALIDE' | 'REVOQUE'; certificat: Certificat };

export default function Verification() {
    return (
        <Suspense fallback={<p>Chargement…</p>}>
            <VerificationService/>
        </Suspense>
    );
}


function VerificationService() {
    const { identifiant } = useParams<{ identifiant: string }>();
    const [res, setRes] = useState<Resultat | null>(null);
    const [erreur, setErreur] = useState('');
    const [image, setImage] = useState<'chargement' | 'ok' | 'erreur'>('chargement');

    useEffect(() => {
        api<Resultat>(`/verification/${encodeURIComponent(identifiant)}`)
            .then(setRes)
            .catch(() => setErreur('Vérification impossible pour le moment (ou trop de requêtes). Réessayez dans un instant.'));
    }, [identifiant]);

    const urlApercu = `${process.env.NEXT_PUBLIC_API_URL}/verification/${encodeURIComponent(identifiant)}/apercu`;
    const revoque = res?.resultat === 'REVOQUE';
    const c = res && res.resultat !== 'NON_TROUVE' ? res.certificat : null;

    return (
        <main className="verif">
            <div className="verif-card">
                <Link href="/" className="verif-brand"><span className="verif-mark"></span>E-Admin</Link>
                <h1>Vérification d’un certificat</h1>
                <p className="verif-id">Identifiant : <span className="verif-mono">{identifiant}</span></p>

                {!res && !erreur && <p>Vérification en cours…</p>}
                {erreur && <div className="verif-box rouge">{erreur}</div>}

                {res?.resultat === 'NON_TROUVE' && (
                    <div className="verif-box gris">
                        <strong>Aucun document trouvé</strong>
                        <p>Aucun certificat ne correspond à cet identifiant. Vérifiez la saisie ou le QR Code.</p>
                    </div>
                )}

                {c && (
                    <>
                        <div className={`verif-box ${revoque ? 'rouge' : 'vert'}`}>
                            <strong>{revoque ? 'RÉVOQUÉ : ce document n’est plus valide' : 'Document enregistré et valide'}</strong>
                            <p>
                                {revoque ? 'Les informations ci-dessous sont celles du document au moment de son enregistrement.' : 'Ce certificat a bien été enregistré dans E-Admin.'}
                            </p>
                        </div>

                        <div className="verif-apercu-titre">Informations du certificat</div>
                        <dl className={`verif-infos ${revoque ? 'revoque' : ''}`}>
                            <div><dt>Document</dt><dd>{c.titre}</dd></div>
                            <div><dt>N° de dossier</dt><dd className="verif-mono">{c.numeroDossier ?? '—'}</dd></div>
                            <div><dt>Titulaire</dt><dd>{c.prenom} {c.nom}</dd></div>
                            <div><dt>Date de naissance</dt><dd>{formaterDate(c.dateNaissance)}</dd></div>
                            <div><dt>Lieu de naissance</dt><dd>{c.lieuNaissance ?? '—'}</dd></div>
                            <div><dt>Père</dt><dd>{c.nomPere ?? '—'}</dd></div>
                            <div><dt>Mère</dt><dd>{c.nomMere ?? '—'}</dd></div>
                            <div><dt>Adresse</dt><dd>{c.adresse ?? '—'}</dd></div>
                            <div>
                                <dt>Enregistré le</dt>
                                <dd>{c.dateEnregistrement ? new Date(c.dateEnregistrement).toLocaleDateString('fr-FR') : '—'}</dd>
                            </div>
                        </dl>

                        <div className="verif-apercu">
                            <div className="verif-apercu-titre">Aperçu du document enregistré</div>
                            <div className={`verif-feuille ${revoque ? 'revoque' : ''}`}>
                                {image === 'chargement' && <div className="verif-attente">Chargement de l’aperçu…</div>}
                                {image === 'erreur' && <div className="verif-attente">Aperçu indisponible pour le moment.</div>}
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={urlApercu}
                                    alt="Aperçu du certificat"
                                    draggable={false}
                                    style={{ display: image === 'ok' ? 'block' : 'none' }}
                                    onLoad={() => setImage('ok')}
                                    onError={() => setImage('erreur')}
                                />
                                {revoque && image === 'ok' && <div className="verif-tampon">RÉVOQUÉ</div>}
                            </div>
                            <p className="verif-note" style={{ marginTop: 8 }}>
                                Image de la première page du document signé. Le fichier original n’est pas
                                téléchargeable depuis cette page.
                            </p>
                        </div>

                        {c.empreinte && (
                            <div className="verif-apercu">
                                <div className="verif-apercu-titre">Empreinte SHA-256 du document enregistré</div>
                                <p className="verif-hash">{c.empreinte}</p>
                                <p className="verif-note" style={{ marginTop: 8 }}>
                                    Si vous détenez un exemplaire PDF, calculez son empreinte SHA-256 : elle doit être
                                    identique à celle-ci.
                                </p>
                            </div>
                        )}
                    </>
                )}

                <p className="verif-note">
                    Cette vérification est technique : elle confirme l’enregistrement du document dans E-Admin et
                    ne garantit pas à elle seule sa valeur juridique.
                </p>
            </div>
        </main>
    );
}