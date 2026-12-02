# Scénario de démonstration — Smart Parking

Durée cible : **6 à 8 minutes** (+ questions).

---

## 0. Avant la soutenance — checklist

| Étape | Commande / action |
|---|---|
| MongoDB démarré | Service local ou cluster Atlas réveillé. |
| Backend | `cd backend && npm run dev` → `http://localhost:5000/api/health` renvoie `connected`. |
| Données fraîches | `npm run seed` (idempotent). |
| Frontend | `cd frontend && npm run dev` → `http://localhost:5173`. |
| Comptes | Démo : `yassine@smartparking.demo` / `Demo1234!` — Admin : `ADMIN_EMAIL` / `ADMIN_PASSWORD` du `.env`. |
| Navigateur | Onglets préparés : accueil, réservations, admin. Zoom 100 %. |
| Réseau | Éviter les mises à jour Windows et les notifications pendant la démo. |

> Astuce : prévoir un créneau **dans 2–3 heures** ou demain, pour éviter tout conflit avec l'heure réelle.

---

## 1. Introduction (30 s)

> « Smart Parking est une application web de réservation de places de parking à Casablanca. Elle répond à un problème simple : on tourne en ville sans savoir où se garer. L'utilisateur voit les places libres en temps réel, réserve un créneau d'une heure, et l'administrateur pilote les parkings et les réservations depuis un back-office. »

Stack annoncée en une phrase :

> « React + Vite + Tailwind côté client, Express + MongoDB côté serveur, JWT pour l'authentification, Leaflet pour la carte et Recharts pour les statistiques. »

---

## 2. Page d'accueil publique (30 s)

1. Ouvrir `/`.
2. Montrer le hero, le ton sombre, la couleur néon verte, les appels à l'action.
3. Cliquer sur **« Se connecter »**.

**Message clé** : identité visuelle premium, responsive, navigation claire.

---

## 3. Connexion utilisateur (30 s)

1. Saisir `yassine@smartparking.demo` / `Demo1234!`.
2. Cliquer sur **Se connecter**.
3. Arriver sur `/app`.

**Message clé** :

> « Le mot de passe est haché avec bcrypt, le serveur renvoie un JWT, et toutes les routes privées vérifient ce token. Le rôle est contrôlé côté serveur, pas seulement dans l'interface. »

---

## 4. Tableau de bord utilisateur (30 s)

Montrer :

- le message de bienvenue personnalisé ;
- la prochaine réservation ;
- les disponibilités en direct ;
- l'accès rapide à la carte et aux parkings.

**Message clé** : l'utilisateur voit immédiatement l'information utile.

---

## 5. Explorer les parkings (45 s)

1. Aller sur **Explorer**.
2. Taper `centre` dans la recherche.
3. Montrer les cartes : nom, adresse, places libres, prix symbolique/aucun paiement.
4. Ouvrir un parking.
5. Montrer la fiche : horaires, adresse, places par étage, bouton **Choisir mon créneau**.

**Message clé** : la disponibilité est calculée côté serveur à partir des réservations confirmées en cours.

---

## 6. Carte interactive (30 s)

1. Aller sur **Carte**.
2. Montrer les marqueurs Leaflet/OpenStreetMap.
3. Cliquer sur un marqueur → popup avec le nom et le lien vers la fiche.

**Message clé** : les coordonnées viennent de la base, la carte est centrée sur Casablanca.

---

## 7. Réservation — parcours principal (90 s)

1. Depuis une fiche parking, cliquer sur **Choisir mon créneau**.
2. Montrer que la date et l'heure sont **préremplies par le serveur** avec le prochain créneau réservable.
3. Changer éventuellement la date ou l'heure.
4. Montrer la grille : places vertes = libres, rouges = réservées, grises = inactives.
5. Cliquer sur une place verte (ex. **A01**).
6. Montrer le récapitulatif à droite : parking, date, créneau, place.
7. Cliquer sur **Confirmer la réservation**.
8. Arriver sur la page de confirmation : référence, date, créneau, bouton d'impression.

**Message clé** :

> « Le créneau dure exactement une heure. Le serveur revalide tout : place active, parking actif, horaires, passé, conflit. Et un index unique partiel MongoDB empêche deux personnes de réserver la même place au même moment, même si les requêtes arrivent en parallèle. »

---

## 8. Mes réservations et annulation (45 s)

1. Aller sur **Réservations**.
2. Montrer les onglets **Toutes / Actives / Terminées / Annulées**.
3. Cliquer sur **Annuler** sur la réservation qui vient d'être créée.
4. Confirmer dans la boîte de dialogue.
5. Montrer le toast de succès et le statut **ANNULÉE**.

**Message clé** : l'annulation libère immédiatement le créneau ; l'historique est conservé.

---

## 9. Profil (20 s)

1. Ouvrir **Profil**.
2. Montrer la modification du nom et du mot de passe (ne pas forcément l'exécuter).
3. Montrer les statistiques personnelles.

---

## 10. Back-office administrateur (90 s)

1. Se déconnecter.
2. Se connecter avec le compte admin.
3. Arriver sur `/admin`.

### Tableau de bord

- Cartes : réservations du jour, taux d'occupation, parkings, utilisateurs.
- Graphique 7 jours (Recharts).
- Occupation par parking.
- Répartition des statuts.

**Message clé** : les statistiques sont calculées en base, pas simulées.

### Parkings

1. Ouvrir **Parkings**.
2. Montrer la liste et les actions **Modifier / Désactiver**.
3. Ouvrir **Nouveau parking** et montrer le formulaire (coordonnées, horaires).
4. Fermer sans enregistrer (ou créer un parking de test si le temps le permet).

### Places

1. Ouvrir **Places**.
2. Changer de parking dans le sélecteur.
3. Montrer les places regroupées par étage, l'état actif/inactif.
4. Ouvrir **Nouvelle place**.

### Réservations

1. Ouvrir **Réservations**.
2. Montrer les filtres par statut et par parking.
3. Montrer la pagination et l'action **Annuler**.

**Message clé** : toutes ces routes sont protégées par `requireAuth` + `requireAdmin` côté serveur ; un simple utilisateur reçoit `403`.

---

## 11. Volet technique (60 s) — à adapter selon les questions

### Sécurité

- Mots de passe bcrypt (12 rounds), jamais renvoyés.
- JWT signé, expiration 7 jours.
- Zod valide toutes les entrées ; mises à jour partielles sans valeurs par défaut.
- Helmet, CORS allowlist, rate limiting, sanitisation Mongo.

### Anti-double-réservation

> « La vérification applicative donne un message clair, mais la garantie réelle est l'index unique partiel `{ parkingSpotId: 1, startAt: 1 }` filtré sur `status: "confirmed"`. MongoDB refuse atomiquement le doublon. Le test 08 envoie deux requêtes simultanées : une seule obtient 201, l'autre 409, et il n'y a qu'un document en base. »

### Fuseau horaire

> « Les créneaux sont stockés en UTC mais calculés dans le fuseau du parking, `Africa/Casablanca`. Le serveur renvoie lui-même la date et l'heure locales, car la base tzdata du navigateur peut différer. »

### Tests

- 17 scénarios backend (dont concurrence, rôles, horaires, annulation).
- 13 vérifications de fumée frontend → backend.
- Parcours navigateur vérifié (connexion, réservation, annulation, admin).

---

## 12.Conclusion (20 s)

> « Le projet couvre le parcours complet : découverte, réservation, gestion, administration et statistiques. Les règles critiques sont garanties côté serveur, l'interface est responsive et le déploiement cible Vercel avec MongoDB Atlas. »

---

## 13.Questions fréquentes du jury

| Question | Réponse courte |
|---|---|
| Pourquoi un index partiel plutôt qu'une transaction ? | MongoDB garantit l'unicité atomiquement sur l'index ; une transaction multi-documents serait plus lourde et inutile ici. Le filtre `confirmed` permet de réutiliser un créneau annulé. |
| Que se passe-t-il si deux personnes cliquent en même temps ? | Une requête insère, l'autre reçoit `11000` → `409 SLOT_ALREADY_BOOKED`. Test 08. |
| Comment empêcher un utilisateur de devenir admin ? | Le contrôleur force `role: 'user'` à l'inscription ; le rôle est vérifié à chaque requête admin. |
| Les mots de passe sont-ils stockés en clair ? | Non, bcrypt 12 rounds, champ `select: false`, jamais sérialisé. |
| Comment sont calculées les places libres ? | Réservations `confirmed` qui chevauchent le créneau, soustraites des places actives. |
| Pourquoi ne pas supprimer un parking ? | Intégrité historique : désactivation logique, les réservations passées restent consultables. |
| Que se passe-t-il après le créneau ? | Passage automatique en `completed` lors de la prochaine lecture (`syncCompletedReservations`). |
| Le frontend peut-il contourner les règles ? | Non : toutes les règles critiques sont revalidées côté serveur ; le frontend n'est qu'une interface. |
| Pourquoi Vercel + Atlas ? | Déploiement simple, gratuit pour une démo, scalable ; l'API Express est détectée comme Function. |
| Comment sont protégés les secrets ? | `.env` gitignoré, variables Vercel côté serveur, aucun secret dans les variables `VITE_*`. |

---

## 14. Plan B

| Problème | Solution |
|---|---|
| Pas de réseau | Démo 100 % locale : MongoDB local + backend + frontend. |
| Atlas en veille | Réveiller le cluster 5 minutes avant. |
| Créneau déjà passé | Choisir demain ; le serveur propose de toute façon le prochain créneau. |
| Conflit de réservation | Choisir une autre place ; le message `409` est explicite. |
| Build Vercel indisponible | Montrer la version locale, puis les URLs publiques en capture. |
