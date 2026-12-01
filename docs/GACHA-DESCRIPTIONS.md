# Gacha description sources

The Guide's existing descriptions take precedence. Original card-specific descriptions are provided in the Gacha data and scripts. Missing descriptions may be supplemented by short excerpts of wiki-authored article leads, under CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/). Each imported record contains the credited contributors, article title, permanent revision URL, license and an indication that the excerpt was edited for display. Game dialogue, Hunter's Journal quotations, artwork and music are not imported by this tool.

Run from the Guide repository:

    npm run build:api
    npm run import:gacha-descriptions
    npm run build:api
    npm run audit:gacha-descriptions
    npm run test:gacha-catalogue

The import is an explicit developer operation. It only considers missing descriptions, requires an exact subject and compatible game, and reports uncertain or unavailable articles rather than inventing descriptions. Review the new manifest and any unresolved records before committing and releasing. The app should only release v1.12.5 when the staged catalogue has 100% description coverage. No network request is added to normal application use.
