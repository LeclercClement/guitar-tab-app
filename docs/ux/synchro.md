# Fiche UX — Synchronisation entre appareils

## 1. Ce que fait l'utilisateur
Clément colle une fois un jeton GitHub sur le Mac, puis sur l'iPad. Ensuite, il n'y pense plus : les états, repères, réglages des lecteurs, métronome, plan de travail et guitares sont les mêmes sur les deux appareils. Les fichiers des morceaux restent importés sur chaque appareil depuis `Guitare/`.

## 2. Disposition
Aucun nouvel écran. Le menu « ⋯ » de la bibliothèque a un nouvel élément en tête, **Synchronisation…**, présent même quand la bibliothèque est vide (on peut l'activer avant le premier import). Il ouvre une fenêtre (`.confirm.sheet`, comme les fiches de « Mes guitares ») :

```
┌──────────────────────────────────────┐
│           Synchronisation            │
│ Mêmes réglages sur le Mac et l'iPad… │  texte secondaire
│                                      │
│ Jeton GitHub (permission Gists)      │  champ .field, type password
│ [ github_pat_…                     ] │
│ Créer un jeton sur GitHub            │  lien, nouvel onglet
│ (message d'erreur éventuel, rouge)   │
│     Annuler          [ Activer ]     │
└──────────────────────────────────────┘
```

Une fois active, le champ laisse la place à l'état (« Synchronisé à 10:42. », « Synchronisation… », « En attente du réseau… », « La dernière synchronisation a échoué… ») et aux boutons **Synchroniser** (texte) et **OK** (bouton plein, ferme la fenêtre : indispensable sur iPad, sans touche Échap), puis **Désactiver la synchronisation** (texte rouge, sur toute la largeur).

## 3. États et messages
| Situation | Ce que voit Clément |
|---|---|
| Activation en cours | Bouton « Activation… », désactivé |
| Jeton refusé à l'activation | « GitHub refuse ce jeton. Vérifiez qu'il a la permission Gists en lecture et écriture. » ; rien n'est gardé |
| Pas de réseau à l'activation | « Activation impossible pour l'instant. Vérifiez la connexion, puis réessayez. » |
| Jeton expiré ou révoqué plus tard | Bannière rouge sur la bibliothèque et « Mes guitares » : « La synchronisation est arrêtée : GitHub refuse le jeton (expiré ou révoqué). » + **Renouveler** (rouvre la fenêtre, bouton « Remplacer le jeton ») |
| Hors ligne | Rien d'affiché hors de la fenêtre : les modifications partent au retour du réseau |

Quand la synchro est active, la bannière « pensez à sauvegarder » disparaît : les réglages sont déjà à l'abri. La sauvegarde dans un fichier reste dans le menu.

## 4. Accessibilité
Champ et boutons de 44 pt, champ en 17 px (pas de zoom sur iPad). Le message d'erreur est dans un `role="alert"`, l'état dans un `role="status"`. Échap ferme la fenêtre.
