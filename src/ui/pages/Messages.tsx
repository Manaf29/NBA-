import { useState } from 'react';
import { INFOS_NOTIF, effacerMessages, nonLues, type CatNotif, type Notif } from '../../moteur/notifications';
import { formaterDate, nomSaison } from '../../moteur/saison';
import { Carte, useJeu, useEtatVue, type Vue } from '../commun';

/** Où mène un message : la page de l'événement (avec le bon onglet), sinon l'article d'origine. */
const LIBELLES_PAGE: Record<string, string> = {
  recompenses: 'Voir le classement',
  freeagency: 'Voir la free agency',
  salle: 'Choisir',
  international: 'Voir les sélections',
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
  if (!n.page) {
    // Sans page : le joueur concerné, sinon l'article d'origine.
    if (n.joueurId) return { vue: { page: 'joueur', id: n.joueurId }, libelle: 'Voir sa fiche' };
    if (n.actuId) return { vue: { page: 'actualites', article: n.actuId }, libelle: 'Lire l’article' };
    return null;
  }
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
  // Anciens messages des droits de nom : droit sur la bonne carte.
  const ancre = n.ancre ?? (n.page === 'salle' && /droits de nom/i.test(n.titre) ? 'droits-nom' : undefined);
  const id = n.pageId ?? (n.page === 'vestiaire' || n.page === 'joueur' ? n.joueurId : undefined);
  const vue = { page: n.page, id, onglet, type: onglet, article: n.actuId, ancre } as unknown as Vue;
  const libelle =
    n.page === 'recompenses' && n.titre.includes('ladder')
      ? 'Voir le MVP ladder'
      : n.page === 'equipe' && n.onglet === 'club'
        ? 'Voir les maillots retirés'
        : (LIBELLES_PAGE[n.page] ?? 'Ouvrir');
  return { vue, libelle };
}

/** Catégorie d'un message (les anciens messages des droits de nom passent en Marketing). */
function categorie(n: Notif): CatNotif {
  return n.cat === 'transaction' && /droits de nom/i.test(n.titre) ? 'marketing' : n.cat;
}

function LigneMessage({ n }: { n: Notif }) {
  const { ligue, aller, actualiser } = useJeu();
  const [ouvert, setOuvert] = useState(false);
  const i = INFOS_NOTIF[categorie(n)] ?? INFOS_NOTIF.info;
  const dest = destinationMessage(n);
  const marquerLu = () => {
    const x = ligue.notifications?.find((y) => y.id === n.id);
    if (x && !x.lu) x.lu = true;
  };
  return (
    <div className={`msg ${n.lu ? '' : 'msg-nonlu'}`}>
      <div className="msg-tete">
        <button
          className="msg-clic"
          title={dest ? dest.libelle : 'Lire le message'}
          onClick={async () => {
            marquerLu();
            // Un message qui demande d'agir mène directement à l'endroit où le faire.
            if (dest) aller(dest.vue);
            else setOuvert(!ouvert);
            await actualiser();
          }}
        >
          <span className="msg-icone">{i.nom}</span>
          <span className="msg-titre">
            {n.titre}
            <small>{n.texte}</small>
          </span>
          <span className="sous-titre msg-date">{n.saison === ligue.saison ? formaterDate(ligue, n.jour, true) : nomSaison(n.saison)}</span>
          {dest && <span className="msg-aller">{dest.libelle} →</span>}
        </button>
        <button
          className="msg-effacer"
          title="Effacer ce message"
          aria-label="Effacer ce message"
          onClick={async () => {
            effacerMessages(ligue, [n.id]);
            await actualiser();
          }}
        >
          ✕
        </button>
      </div>
      {ouvert && !dest && (
        <div className="msg-corps">
          <p style={{ margin: '4px 0 8px' }}>{n.texte}</p>
        </div>
      )}
    </div>
  );
}

/** Liste de messages : un clic mène à l'endroit où agir (ou déplie le message s'il n'y a rien à faire). */
export function ListeMessages({ liste }: { liste: Notif[] }) {
  if (!liste.length) return <p className="sous-titre">Aucun message.</p>;
  return (
    <div className="msgs">
      {liste.map((n) => (
        <LigneMessage key={n.id} n={n} />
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
  const liste = mobile ? toutes : toutes.filter((n) => (cat === 'tous' ? true : cat === 'nonlus' ? !n.lu : categorie(n) === cat));
  const nb = nonLues(ligue).length;
  return (
    <Carte
      titre={`Messages${nb ? ` (${nb} non lu${nb > 1 ? 's' : ''})` : ''}`}
      actions={
        <div className="ligne-actions">
          {nb > 0 && (
            <button
              className="btn"
              onClick={async () => {
                for (const n of ligue.notifications ?? []) n.lu = true;
                await actualiser();
              }}
            >
              Tout marquer comme lu
            </button>
          )}
          {toutes.some((n) => n.lu) && (
            <button
              className="btn"
              onClick={async () => {
                effacerMessages(
                  ligue,
                  toutes.filter((n) => n.lu).map((n) => n.id),
                );
                await actualiser();
              }}
            >
              Effacer les lus
            </button>
          )}
          {liste.length > 0 && (
            <button
              className="btn"
              onClick={async () => {
                const quoi = cat === 'tous' || mobile ? 'tous les messages' : 'les messages de ce filtre';
                if (!window.confirm(`Vider ${quoi} (${liste.length}) ? Ils seront effacés pour de bon.`)) return;
                effacerMessages(
                  ligue,
                  liste.map((n) => n.id),
                );
                await actualiser();
              }}
            >
              Vider
            </button>
          )}
        </div>
      }
    >
      {/* Sur téléphone : pas de filtres, juste tous les messages, au calme. */}
      <div className="ligne-actions masque-mobile" style={{ flexWrap: 'wrap', marginBottom: 10 }}>
        {(['tous', 'nonlus', ...(Object.keys(INFOS_NOTIF) as CatNotif[])] as const).map((k) => (
          <button key={k} className={`btn ${cat === k ? 'btn-principal' : ''}`} onClick={() => setCat(k)}>
            {k === 'tous' ? 'Tous' : k === 'nonlus' ? 'Non lus' : `${INFOS_NOTIF[k].nom}`}
          </button>
        ))}
      </div>
      <ListeMessages liste={liste.slice(0, 120)} />
    </Carte>
  );
}
