import type React from 'react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ATTRIBUTS } from '../moteur/notes';
import { numeroDe } from '../moteur/maillots';
import { palmaresJoueur } from '../moteur/palmaresJoueur';
import { profilJoueur } from '../moteur/profils';
import { nomSaison } from '../moteur/saison';
import { moyennes } from '../moteur/stats';
import { classementConference } from '../moteur/classement';
import { formaterMillions } from '../moteur/contrats';
import { libelleContrat } from './contrat';
import { BadgeAllStar, Logo, Note, Potentiel, couleurNote, useJeu } from './commun';

const f1 = (x: number) => x.toFixed(1).replace('.', ',');

/** Fiche express d'un joueur (survol de son nom, façon Football Manager). */
function CarteApercu({ id, pied = 'Clique pour ouvrir sa fiche complète' }: { id: string; pied?: string }) {
  const { ligue } = useJeu();
  const j = ligue.joueurs[id];
  if (!j) return null;
  const equipe = ligue.equipes.find((e) => e.id === j.equipeId);
  const s = ligue.stats.saison[id]?.mj ? moyennes(ligue.stats.saison[id]) : null;
  const ref = !s && j.reference?.pts !== undefined && !j.genere ? j.reference : null;
  const pal = palmaresJoueur(ligue, id);
  const recompenses = [
    ...pal.groupes.map((g) => `${g.details.length > 1 ? `${g.details.length}× ` : ''}${g.libelle}`),
    ...pal.avantPartie.map((x) => `${x.n > 1 ? `${x.n}× ` : ''}${x.libelle}`),
  ].slice(0, 4);
  const profil = profilJoueur(j);
  const bilan = equipe
    ? classementConference(ligue.equipes, Object.values(ligue.resultats), equipe.conference).find((l) => l.equipeId === equipe.id)
    : undefined;
  return (
    <div className="apercu-joueur" style={{ borderTopColor: equipe?.couleurs[0] ?? 'var(--accent)' }}>
      <div className="apercu-tete">
        {equipe ? <Logo equipe={equipe} taille={34} /> : <span className="apercu-libre">AL</span>}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="apercu-nom">
            {equipe && <span className="apercu-num">#{numeroDe(j)}</span>} {j.nom} <BadgeAllStar id={j.id} />
          </div>
          <div className="sous-titre">
            {equipe ? `${equipe.ville} ${equipe.nom}` : 'Agent libre'} · {j.poste} · {j.age} ans · {(j.taille / 100).toFixed(2).replace('.', ',')} m
          </div>
        </div>
        <div className="apercu-notes">
          <div>
            <Note valeur={j.general} />
            <span>Note</span>
          </div>
          <div>
            <Potentiel j={j} />
            <span>Potentiel</span>
          </div>
        </div>
      </div>
      <div className="sous-titre apercu-ligne">
        {profil.archetype} · {j.contrat ? `${formaterMillions(j.contrat.salaire)} · ${libelleContrat(j.contrat)}` : 'sans contrat'}
        {j.blessure ? ` · 🚑 ${j.blessure.nom} (${j.blessure.joursRestants} j)` : ''}
      </div>
      {(s || ref) && (
        <div className="apercu-stats">
          <span className="sous-titre">{s ? `Saison ${nomSaison(ligue.saison)} · ${s.mj} m.` : 'Moyennes réelles'}</span>
          <strong>{f1(s ? s.pts : ref!.pts)}</strong> pts <strong>{f1(s ? s.reb : ref!.reb)}</strong> reb <strong>{f1(s ? s.ast : ref!.pas)}</strong> pd
          {s && <> · {Math.round(s.fgPct * 100)} % au tir</>}
        </div>
      )}
      {equipe && bilan && bilan.v + bilan.d > 0 && (
        <div className="apercu-stats">
          <span className="sous-titre">Équipe</span>
          <strong>
            {bilan.v}-{bilan.d}
          </strong>{' '}
          · {bilan.rang}
          {bilan.rang === 1 ? 'er' : 'e'} à l’{equipe.conference === 'Est' ? 'Est' : 'Ouest'}
          {bilan.serie ? ` · série ${bilan.serie}` : ''}
        </div>
      )}
      {recompenses.length > 0 && <div className="apercu-recomp">🏅 {recompenses.join(' · ')}</div>}
      <div className="apercu-attributs">
        {ATTRIBUTS.map((a) => {
          const v = j.attributs[a.cle] ?? 0;
          return (
            <div key={a.cle} className="apercu-attr" title={a.nom}>
              <span>{a.nom}</span>
              <b style={{ color: couleurNote(v) }}>{v}</b>
            </div>
          );
        })}
      </div>
      {pied && <div className="sous-titre apercu-pied">{pied}</div>}
    </div>
  );
}

/** Enveloppe : affiche l'aperçu après un court survol, placé à côté de l'élément sans sortir de l'écran. */
export function SurvolJoueur({ id, children }: { id: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const bulle = useRef<HTMLDivElement>(null);
  const minuteur = useRef<number | undefined>(undefined);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  // L'aperçu suit la souris (pointerType 'mouse') : au toucher, un appui ouvre directement la fiche.
  // (On ne se fie pas à « (hover: hover) » : un Chromebook à écran tactile le déclare faux même avec une souris.)
  useEffect(() => () => window.clearTimeout(minuteur.current), []);
  useLayoutEffect(() => {
    if (!pos || !bulle.current) return setPlace(null);
    const r = bulle.current.getBoundingClientRect();
    const marge = 10;
    let left = pos.x;
    let top = pos.y + 6;
    if (left + r.width > window.innerWidth - marge) left = window.innerWidth - r.width - marge;
    if (top + r.height > window.innerHeight - marge) top = Math.max(marge, pos.y - r.height - 30);
    setPlace({ left: Math.max(marge, left), top });
  }, [pos]);
  const ouvrir = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    window.clearTimeout(minuteur.current);
    minuteur.current = window.setTimeout(() => {
      const r = ref.current?.getBoundingClientRect();
      if (r) setPos({ x: r.left, y: r.bottom });
    }, 380);
  };
  const fermer = () => {
    window.clearTimeout(minuteur.current);
    setPos(null);
  };
  return (
    <span ref={ref} onPointerEnter={ouvrir} onPointerLeave={fermer} onPointerDown={fermer} className="survol-joueur">
      {children}
      {pos &&
        createPortal(
          <div ref={bulle} className="apercu-bulle" style={{ left: place?.left ?? pos.x, top: place?.top ?? pos.y, visibility: place ? 'visible' : 'hidden' }}>
            <CarteApercu id={id} />
          </div>,
          document.body,
        )}
    </span>
  );
}

/** Fiche express ouverte en bas de l'écran (au toucher, sans quitter la page). */
export function FicheEnBas({ id, onFermer }: { id: string | null; onFermer: () => void }) {
  const { aller } = useJeu();
  if (!id) return null;
  return createPortal(
    <div className="fiche-en-bas" onClick={onFermer}>
      <div className="fiche-en-bas-boite" onClick={(e) => e.stopPropagation()}>
        <CarteApercu id={id} pied="" />
        <div className="ligne-actions">
          <button className="btn" onClick={() => aller({ page: 'joueur', id })}>
            Fiche complète
          </button>
          <button className="btn btn-principal" onClick={onFermer}>
            Fermer
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
