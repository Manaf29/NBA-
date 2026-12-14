import { useState } from 'react';
import { INFOS_NOTIF, nonLues, type CatNotif, type Notif } from '../../moteur/notifications';
import { formaterDate, nomSaison } from '../../moteur/saison';
import { Carte, useJeu, useEtatVue, type Vue } from '../commun';

/** Où mène un message : la page de l'événement (avec le bon onglet), sinon l'article d'origine. */
const LIBELLES_PAGE: Record<string, string> = {
  recompenses: 'Voir le classement',
  allstar: 'Voir le All-Star',
  playoffs: 'Voir les playoffs',
  ceremonie: 'Voir la cérémonie',
  transactions: 'Voir les transactions',
  actualites: 'Lire l’article',
  draft: 'Voir la draft',
  proprio: 'Voir le proprio',
  commissaire: 'Voir la réunion',
  vestiaire: 'Voir le vestiaire',
  echanges: 'Voir les échanges',
  equipe: 'Voir mon équipe',
  coach: 'Voir ma fiche',
  joueur: 'Voir sa fiche',
  dossiers: 'Ouvrir le dossier',
  rapports: 'Lire le rapport',
  siege: 'Voir le siège',
  agenda: 'Voir l’agenda',
  audiences: 'Voir les audiences',
  droitstv: 'Voir les droits TV',
  expansionsiege: 'Voir l’expansion',
  liguesinter: 'Voir les ligues internationales',
  calendriersiege: 'Voir le calendrier',
  etranger: 'Voir les matchs à l’étranger',
};

export function destinationMessage(n: Notif): { vue: Vue; libelle: string } | null {
  if (!n.page) return null;
  // Anciens messages sans onglet : on le déduit du titre.
  const onglet =
    n.onglet ??
    (n.page === 'recompenses'
      ? /rookie du mois/i.test(n.titre)
        ? 'rookieMois'
        : /joueur du mois/i.test(n.titre)
          ? 'mois'
          : /semaine/i.test(n.titre)
            ? 'semaine'
            : undefined
      : undefined);
  const vue = { page: n.page, id: n.pageId, onglet, type: onglet, article: n.actuId } as unknown as Vue;
  const libelle =
    n.page === 'recompenses' && n.titre.includes('ladder')
      ? 'Voir le MVP ladder'
      : n.page === 'equipe' && n.onglet === 'club'
        ? 'Voir les maillots retirés'
        : (LIBELLES_PAGE[n.page] ?? 'Ouvrir');
  return { vue, libelle };
}

function LigneMessage({ n, ouvert, basculer }: { n: Notif; ouvert: boolean; basculer: () => void }) {
  const { ligue, aller } = useJeu();
  const i = INFOS_NOTIF[n.cat];
  const dest = destinationMessage(n);
  return (
    <div className={`msg ${n.lu ? '' : 'msg-nonlu'}`}>
      <button className="msg-tete" onClick={basculer}>
        <span className="msg-icone">{i.emoji}</span>
        <span className="msg-titre">{n.titre}</span>
        <span className="sous-titre msg-date">{n.saison === ligue.saison ? formaterDate(ligue, n.jour, true) : nomSaison(n.saison)}</span>
      </button>
      {ouvert && (
        <div className="msg-corps">
          <p style={{ margin: '4px 0 8px' }}>{n.texte}</p>
          <div className="ligne-actions">
            {dest && (
              <button className="btn btn-principal" onClick={() => aller(dest.vue)}>
                {dest.libelle} ▸
              </button>
            )}
            {n.joueurId && ligue.joueurs[n.joueurId] && (
              <button className="btn" onClick={() => aller({ page: 'joueur', id: n.joueurId! })}>
                Voir {ligue.joueurs[n.joueurId].nom}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Liste de messages : un clic ouvre le détail et marque comme lu. */
export function ListeMessages({ liste }: { liste: Notif[] }) {
  const { ligue, actualiser } = useJeu();
  const [ouvert, setOuvert] = useState<string | null>(null);
  if (!liste.length) return <p className="sous-titre">Aucun message.</p>;
  return (
    <div className="msgs">
      {liste.map((n) => (
        <LigneMessage
          key={n.id}
          n={n}
          ouvert={ouvert === n.id}
          basculer={() => {
            setOuvert(ouvert === n.id ? null : n.id);
            if (!n.lu) {
              const x = ligue.notifications?.find((y) => y.id === n.id);
              if (x) x.lu = true;
              void actualiser();
            }
          }}
        />
      ))}
    </div>
  );
}

/** Boîte de réception complète, avec filtres. */
export function Messages() {
  const { ligue, actualiser } = useJeu();
  const [cat, setCat] = useEtatVue<CatNotif | 'tous' | 'nonlus'>('cat', 'tous');
  const toutes = [...(ligue.notifications ?? [])].reverse();
  const mobile = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 640px)').matches;
  const liste = mobile ? toutes : toutes.filter((n) => (cat === 'tous' ? true : cat === 'nonlus' ? !n.lu : n.cat === cat));
  const nb = nonLues(ligue).length;
  return (
    <Carte
      titre={`📬 Messages${nb ? ` (${nb} non lu${nb > 1 ? 's' : ''})` : ''}`}
      actions={
        nb > 0 && (
          <button
            className="btn"
            onClick={async () => {
              for (const n of ligue.notifications ?? []) n.lu = true;
              await actualiser();
            }}
          >
            Tout marquer comme lu
          </button>
        )
      }
    >
      {/* Sur téléphone : pas de filtres, juste tous les messages, au calme. */}
      <div className="ligne-actions masque-mobile" style={{ flexWrap: 'wrap', marginBottom: 10 }}>
        {(['tous', 'nonlus', ...(Object.keys(INFOS_NOTIF) as CatNotif[])] as const).map((k) => (
          <button key={k} className={`btn ${cat === k ? 'btn-principal' : ''}`} onClick={() => setCat(k)}>
            {k === 'tous' ? 'Tous' : k === 'nonlus' ? 'Non lus' : `${INFOS_NOTIF[k].emoji} ${INFOS_NOTIF[k].nom}`}
          </button>
        ))}
      </div>
      <ListeMessages liste={liste.slice(0, 120)} />
    </Carte>
  );
}
