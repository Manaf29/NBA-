import { useEffect, useState } from 'react';
import { candidatsMaillot, ceremoniesPrevues, ecarterCandidat, maillotsRetires, retirerMaillot, type MaillotRetire } from '../moteur/maillots';
import { formaterDate, nomSaison } from '../moteur/saison';
import { salleDe } from '../moteur/salles';
import type { Equipe } from '../moteur/types';
import { Carte, Logo, useJeu } from './commun';

/** Bannière accrochée au plafond : maillot aux couleurs du club, numéro et nom. */
export function Banniere({ m, equipe, taille = 92 }: { m: Pick<MaillotRetire, 'numero' | 'nom'>; equipe: Equipe; taille?: number }) {
  const [c1, c2] = equipe.couleurs;
  const clair = (c: string) => {
    const n = parseInt(c.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
    return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 150;
  };
  const texte = clair(c1) ? '#111' : '#fff';
  const nomCourt = m.nom.split(' ').slice(-1)[0].toUpperCase();
  return (
    <svg viewBox="0 0 100 130" width={taille} height={taille * 1.3} role="img" aria-label={`${m.numero} ${m.nom}`}>
      <line x1="50" y1="0" x2="50" y2="8" stroke="#9aa3b5" strokeWidth="1.5" />
      <path d="M10 8 H90 V112 L50 128 L10 112 Z" fill={c1} stroke={c2} strokeWidth="3" />
      <path d="M16 14 H84 V108 L50 121 L16 108 Z" fill="none" stroke={c2} strokeOpacity="0.6" strokeWidth="1" />
      {/* petit maillot */}
      <path d="M36 20 L44 17 Q50 22 56 17 L64 20 L68 30 L62 32 L62 46 L38 46 L38 32 L32 30 Z" fill={c2} opacity="0.9" />
      <text x="50" y="82" textAnchor="middle" fontFamily="Georgia, serif" fontWeight="900" fontSize={m.numero.length > 2 ? 26 : 34} fill={texte}>
        {m.numero}
      </text>
      <text
        x="50"
        y="100"
        textAnchor="middle"
        fontFamily="system-ui, sans-serif"
        fontWeight="800"
        fontSize={nomCourt.length > 9 ? 7 : 9}
        fill={texte}
        letterSpacing="0.8"
      >
        {nomCourt}
      </text>
    </svg>
  );
}

/** Les maillots retirés d'un club, les cérémonies à venir, et pour ton club : qui honorer. */
export function CarteMaillots({ id }: { id: string }) {
  const { ligue, actualiser } = useJeu();
  const [ceremonie, setCeremonie] = useState<MaillotRetire | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const equipe = ligue.equipes.find((e) => e.id === id)!;
  const liste = maillotsRetires(ligue, id);
  const prevues = ceremoniesPrevues(ligue, id);
  const chezMoi = id === ligue.equipeJoueur;
  const candidats = chezMoi ? candidatsMaillot(ligue) : [];
  const salle = salleDe(ligue, id);
  return (
    <Carte titre={`Maillots retirés · au plafond de ${salle.nom}`}>
      {ceremonie && <Ceremonie m={ceremonie} equipe={equipe} onFermer={() => setCeremonie(null)} />}
      {liste.length === 0 ? (
        <p className="sous-titre">Aucun maillot retiré pour l’instant. Les premières légendes du club viendront.</p>
      ) : (
        <div className="plafond">
          {liste.map((m) => (
            <div
              key={m.equipeId + m.numero + m.nom}
              className={`plafond-banniere ${m.ceremonie ? 'cliquable' : ''}`}
              title={m.reel ? `${m.nom} (avant 2026-27)` : `${m.nom} · ${m.bilanClub ?? ''}`}
              onClick={() => m.ceremonie && setCeremonie(m)}
            >
              <Banniere m={m} equipe={equipe} taille={70} />
              <div className="plafond-nom">{m.nom}</div>
              {m.saison && (
                <div className="sous-titre">
                  {m.ceremonie ? '▶ cérémonie ' : ''}
                  {nomSaison(m.saison)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="sous-titre">Le n°6 de Bill Russell est retiré dans toute la ligue.</p>
      {prevues.length > 0 && (
        <div style={{ marginTop: 8 }}>
          {prevues.map((c) => (
            <div key={c.joueurId} className="sous-titre">
              🎗️ Cérémonie prévue : n°{c.numero} de <strong>{c.nom}</strong> —{' '}
              {c.saison === ligue.saison && ligue.phase !== 'intersaison' ? formaterDate(ligue, c.jour) : `début de saison ${nomSaison(c.saison)}`}
            </div>
          ))}
        </div>
      )}
      {chezMoi && candidats.length > 0 && (
        <div className="maillot-candidats">
          <h3 className="fin-titre">Retirer un maillot ?</h3>
          {candidats.map((c) => (
            <div key={c.joueurId} className="projet-option" style={{ gridTemplateColumns: 'auto 1fr', alignItems: 'center' }}>
              <Banniere m={c} equipe={equipe} taille={54} />
              <div style={{ display: 'grid', gap: 4 }}>
                <div>
                  <strong>
                    n°{c.numero} {c.nom}
                  </strong>
                  {c.legende && (
                    <span className="badge" style={{ marginLeft: 6 }}>
                      Légende du club
                    </span>
                  )}
                </div>
                <div className="sous-titre">Chez toi : {c.bilanClub}</div>
                <div className="sous-titre">Carrière : {c.resume}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-principal"
                    onClick={async () => {
                      setMessage(retirerMaillot(ligue, c.joueurId, true));
                      await actualiser();
                    }}
                  >
                    🎗️ Avec une cérémonie
                  </button>
                  <button
                    className="btn"
                    onClick={async () => {
                      setMessage(retirerMaillot(ligue, c.joueurId, false));
                      await actualiser();
                    }}
                  >
                    Retirer sans cérémonie
                  </button>
                  <button
                    className="btn"
                    onClick={async () => {
                      ecarterCandidat(ligue, c.joueurId);
                      await actualiser();
                    }}
                  >
                    Non
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {chezMoi && candidats.length === 0 && (
        <p className="sous-titre">
          C’est toi qui décides pour ton club : quand un joueur qui a marqué les {equipe.nom} (au moins 3 saisons, ou une légende du club) prend sa retraite, il
          apparaît ici et un message te prévient. Tu choisis alors de retirer son numéro, avec ou sans cérémonie.
        </p>
      )}
      {message && <div className="succes">{message}</div>}
    </Carte>
  );
}

/** La cérémonie racontée : la bannière qui monte, l'hommage, le discours. */
function Ceremonie({ m, equipe, onFermer }: { m: MaillotRetire; equipe: Equipe; onFermer: () => void }) {
  const { ligue } = useJeu();
  const [c1, c2] = equipe.couleurs;
  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && onFermer();
    window.addEventListener('keydown', echap);
    return () => window.removeEventListener('keydown', echap);
  }, [onFermer]);
  return (
    <div className="lecteur-fond" onClick={onFermer}>
      <article className="lecteur" onClick={(e) => e.stopPropagation()}>
        <header className="ceremonie-maillot" style={{ background: `radial-gradient(circle at 50% 20%, ${c2}55, ${c1} 45%, #05070d 100%)` }}>
          <div className="ceremonie-faisceau" />
          <div className="ceremonie-banniere">
            <Banniere m={m} equipe={equipe} taille={130} />
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'center' }}>
            <Logo equipe={equipe} taille={34} />
            <span className="mag-titre-journal" style={{ color: '#fff' }}>
              {salleDe(ligue, equipe.id).nom} · {m.saison ? nomSaison(m.saison) : ''}
            </span>
          </div>
          <h1 className="mag-gros-titre" style={{ textAlign: 'center', color: '#fff' }}>
            Le n°{m.numero} de {m.nom} au plafond
          </h1>
        </header>
        <div className="lecteur-corps">
          {(m.ceremonie?.discours ?? []).map((t, i) => (
            <p key={i} className={i === 0 ? 'lecteur-chapo' : ''}>
              {t}
            </p>
          ))}
          <button className="btn" onClick={onFermer}>
            Fermer
          </button>
        </div>
      </article>
    </div>
  );
}
