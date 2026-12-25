# content/briefs.json — les brèves de l'onglet Actu

Rempli automatiquement par une tâche planifiée (trois passages par jour) : quelques infos rap
français du moment, réécrites en deux phrases, chacune avec sa source et un lien.

Format d'une brève (les plus récentes en premier, 40 au maximum) :

```json
{ "id": "2026-12-25-gazo-freeze-code-noir", "date": "2026-12-25T17:30:00+01:00", "title": "…", "text": "…", "source": "Nom du média", "url": "https://…" }
```

Pour retirer une brève : supprimer son bloc dans le fichier et enregistrer. Le site se met à jour
au déploiement suivant. Le site n'affiche que les brèves des 7 derniers jours.
