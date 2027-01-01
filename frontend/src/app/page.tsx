'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, Utilisateur } from '@/lib/api';
import { cheminSelonRole, lireUtilisateur } from '@/lib/session';
import './accueil.css';

function Coche({ taille = 16, couleur = '#1f9d6b', epaisseur = 2.6 }: { taille?: number; couleur?: string; epaisseur?: number }) {
  return (
      <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke={couleur}
           strokeWidth={epaisseur} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m5 12 5 5L20 7" />
      </svg>
  );
}

function Icone({ children }: { children: React.ReactNode }) {
  return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
  );
}

const ETAPES = [
  {
    titre: 'Créer un compte',
    texte: 'Inscrivez-vous avec votre adresse e-mail.',
    icone: (<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6M22 11h-6" /></>),
  },
  {
    titre: 'Déposer le dossier',
    texte: 'Remplissez le formulaire et joignez vos pièces.',
    icone: (<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />),
  },
  {
    titre: 'Payer les frais',
    texte: 'Mobile Money ou carte VISA, en mode simulé.',
    icone: (<><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></>),
  },
  {
    titre: 'Examen par un agent',
    texte: 'Un agent contrôle les pièces et valide.',
    icone: (<><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></>),
  },
  {
    titre: 'Télécharger',
    texte: 'Récupérez votre certificat signé.',
    icone: (<><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.7.7l3.6 3.6A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" /><path d="M14 2v5a1 1 0 0 0 1 1h5M12 18v-6m-3 3 3 3 3-3" /></>),
  },
];

const SUIVI: { label: string; etat: 'ok' | 'now' | '' }[] = [
  { label: 'Demande déposée', etat: 'ok' },
  { label: 'Paiement confirmé', etat: 'ok' },
  { label: 'Examen par un agent', etat: 'now' },
  { label: 'Signature du certificat', etat: '' },
  { label: 'Certificat disponible', etat: '' },
];

export default function Accueil() {
  const router = useRouter();
  const [utilisateur, setUtilisateur] = useState<Utilisateur | null>(null);
  const [frais, setFrais] = useState('10 000 XAF');
  const [faqOuverte, setFaqOuverte] = useState<number | null>(null);
  const [idPublic, setIdPublic] = useState('');

  useEffect(() => {
    setUtilisateur(lireUtilisateur());
    api<{ montant: number; devise: string }>('/parametres/frais')
        .then((f) => setFrais(`${f.montant.toLocaleString('fr-FR')} ${f.devise}`))
        .catch(() => {});
  }, []);

  const lienEspace = utilisateur ? cheminSelonRole(utilisateur.role) : '/connexion';
  const lienDemande = utilisateur ? cheminSelonRole(utilisateur.role) : '/connexion#inscription';

  function verifier(e: React.FormEvent) {
    e.preventDefault();
    const id = idPublic.trim();
    if (id) router.push(`/verification/${encodeURIComponent(id)}`);
  }

  const faq = [
    { q: 'Qui peut faire une demande ?', r: 'Toute personne en possession d’une pièce d’identité en cours de validité (CNI ou passeport) peut créer un compte et déposer une demande.' },
    { q: 'Combien coûte le certificat ?', r: `Les frais de dossier sont de ${frais}. Dans cette version de démonstration, le paiement est simulé : aucune transaction réelle n’est effectuée et aucune donnée bancaire n’est saisie.` },
    { q: 'Combien de temps dure le traitement ?', r: 'Il dépend de l’examen de votre dossier par un agent. Vous suivez le statut de votre demande en permanence depuis votre espace.' },
    { q: 'Puis-je déposer plusieurs demandes ?', r: 'Une seule demande peut être active à la fois. Vous pouvez en créer une nouvelle lorsque la précédente est rejetée, annulée, expirée ou terminée.' },
    { q: 'Que se passe-t-il si ma demande est rejetée ?', r: 'L’agent indique un motif, que vous consultez dans votre espace. Vous pouvez ensuite déposer une nouvelle demande.' },
    { q: 'Comment vérifier un certificat ?', r: 'Saisissez son identifiant public dans la section « Vérifier un document », ou scannez son QR Code. La vérification est technique et ne garantit pas à elle seule la valeur juridique du document.' },
  ];

  return (
      <div className="home">
        <div className="wrap">
          <header className="nav">
            <Link className="brand" href="/">
              <span className="brand-mark"></span>
              <span className="brand-name">E-Admin</span>
            </Link>
            <div className="links">
              <a href="#etapes">Comment ça marche</a>
              <a href="#verifier">Vérifier un document</a>
              {utilisateur ? (
                  <Link className="btn pri sm" href={lienEspace}>Mon espace</Link>
              ) : (
                  <>
                    <Link className="btn out sm" href="/connexion">Se connecter</Link>
                    <Link className="btn pri sm" href="/connexion#inscription">Créer un compte</Link>
                  </>
              )}
            </div>
          </header>

          <section className="hero">
            <div>
              <span className="chip"><i></i>Service disponible en ligne</span>
              <h1>Votre certificat de nationalité, <span className="hl">sans file d’attente.</span></h1>
              <p className="lead">
                Déposez votre dossier depuis chez vous, suivez son avancement en temps réel et
                téléchargez votre certificat signé.
              </p>
              <div className="cta">
                <Link className="btn pri" href={lienDemande}>Commencer ma demande</Link>
                <a className="btn out" href="#verifier">Vérifier un document</a>
              </div>
              <div className="pts">
                <span><Coche />Suivi en temps réel</span>
                <span><Coche />Vérification par QR Code</span>
                <span><Coche />Sans déplacement</span>
              </div>
            </div>

            <div className="vis" aria-hidden="true">
              <div className="blob"></div>
              <div className="panel suivi">
                <div className="svh">
                  <div><div className="lab">Dossier</div><div className="mono">CN-2026-000123</div></div>
                  <span className="tag am">En traitement</span>
                </div>
                <ul className="sv">
                  {SUIVI.map((s) => (
                      <li key={s.label} className={s.etat}>
                        <b>
                          {s.etat === 'ok' && <Coche taille={12} couleur="#fff" epaisseur={4} />}
                          {s.etat === 'now' && <i></i>}
                        </b>
                        {s.label}
                      </li>
                  ))}
                </ul>
              </div>
              <div className="panel cert">
                <div className="ct">CERTIFICAT DE NATIONALITÉ</div>
                <div className="bar" style={{ width: '90%' }}></div>
                <div className="bar" style={{ width: '70%' }}></div>
                <div className="bar" style={{ width: '80%' }}></div>
                <div className="cq">
                  <svg width="64" height="64" viewBox="0 0 8 8" shapeRendering="crispEdges">
                    <rect width="8" height="8" fill="#fff" />
                    <path d="M0 0h3v3H0zM5 0h3v3H5zM0 5h3v3H0z" fill="#0B1F44" />
                    <path d="M1 1h1v1H1zM6 1h1v1H6zM1 6h1v1H1z" fill="#fff" />
                    <path d="M4 0h1v1H4zM4 2h1v2H4zM5 4h1v1H5zM7 4h1v2H7zM5 6h2v1H5zM4 5h1v3H4z" fill="#0B1F44" />
                  </svg>
                  <span className="tag gr">Document valide</span>
                </div>
              </div>
            </div>
          </section>

          <div className="facts">
            <div className="fact"><b>{frais}</b><span>Frais de dossier, paiement simulé</span></div>
            <div className="fact"><b>4 pièces</b><span>Identité, naissance, domicile, photo</span></div>
            <div className="fact"><b>5 Mo</b><span>Maximum par fichier : PDF, JPG ou PNG</span></div>
          </div>

          <section className="sec" id="etapes">
            <div className="head">
              <div className="eyebrow">Comment ça marche</div>
              <h2>De la demande au certificat, en cinq étapes</h2>
            </div>
            <div className="grid5">
              {ETAPES.map((e, i) => (
                  <div className="step" key={e.titre}>
                    <div className="ico"><Icone>{e.icone}</Icone></div>
                    <div className="num">{String(i + 1).padStart(2, '0')}</div>
                    <h3>{e.titre}</h3>
                    <p>{e.texte}</p>
                  </div>
              ))}
            </div>
          </section>

          <section className="band" id="verifier">
            <div className="bandin">
              <div>
                <div className="eyebrow">Vérification publique</div>
                <h2>Un certificat vous est présenté ? Vérifiez-le.</h2>
                <p>
                  Saisissez l’identifiant public imprimé sur le document, ou scannez son QR Code.
                  Aucun compte n’est nécessaire.
                </p>
              </div>
              <form className="vf" onSubmit={verifier}>
                <label htmlFor="idpub">Identifiant public du document</label>
                <input
                    id="idpub"
                    type="text"
                    value={idPublic}
                    onChange={(e) => setIdPublic(e.target.value)}
                    placeholder="ex. k7Hq2mXv9RtP"
                />
                <button type="submit" className="btn pri">Vérifier</button>
                <small>La vérification est technique et ne garantit pas à elle seule la valeur juridique du document.</small>
              </form>
            </div>
          </section>

          <section className="faq">
            <div className="head">
              <div className="eyebrow">FAQ</div>
              <h2>Questions fréquentes</h2>
            </div>
            {faq.map((item, i) => {
              const ouverte = faqOuverte === i;
              return (
                  <div className="faq-item" key={item.q}>
                    <button type="button" className="faq-q" aria-expanded={ouverte} onClick={() => setFaqOuverte(ouverte ? null : i)}>
                      <span>{item.q}</span>
                      <span className="faq-plus">{ouverte ? '−' : '+'}</span>
                    </button>
                    {ouverte && <p className="faq-a">{item.r}</p>}
                  </div>
              );
            })}
          </section>

          <footer className="foot">
            <Link className="brand" href="/">
              <span className="brand-mark"></span>
              <span className="brand-name">E-Admin</span>
            </Link>
            <nav>
              <a href="#">Mentions légales</a>
              <a href="#">Accessibilité</a>
              <a href="#">Contact</a>
              <Link href="/connexion">Espace agent</Link>
            </nav>
          </footer>
        </div>
      </div>
  );
}