export const environment = {
  // Console Google Cloud › Identifiants › ID client OAuth « Application Web ». Public ;
  // doit être identique à GOOGLE_CLIENT_ID de l'API. Vide : bouton Google masqué.
  GOOGLE_CLIENT_ID: '98271711748-6oefqvckol7ha627ub09oj83f62ru9kd.apps.googleusercontent.com',
  // Bloc d'accueil : 'carousel' (anneau de coupes) ou 'slider' (diapositives plein écran).
  // HOME_HERO: 'carousel' as 'carousel' | 'slider',
  HOME_HERO: 'slider' as 'carousel' | 'slider',
  // Bandeau « site en construction » sur les pages client : false au lancement.
  CONSTRUCTION_NOTICE: true,
};
