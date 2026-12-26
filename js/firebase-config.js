// firebase-config.js — partilhado NomarteMZ
var firebaseConfig = {
  apiKey: "AIzaSyDarJP3MngONYBSfXbt8JeT4e4aUXEWFIo",
  authDomain: "nomartemz.firebaseapp.com",
  projectId: "nomartemz",
  storageBucket: "nomartemz.firebasestorage.app",
  messagingSenderId: "1018600526778",
  appId: "1:1018600526778:web:ef96916cbe30dbcb8f4383"
};

if (typeof firebase !== "undefined") {
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
  // Globais usados por main.js, tarefas.js, etc.
  var auth = firebase.auth();
  var db = firebase.firestore();
  // Também em window (alguns scripts usam window.db)
  if (typeof window !== "undefined") {
    window.auth = auth;
    window.db = db;
    window.firebaseConfig = firebaseConfig;
  }
} else {
  console.error("Firebase SDK não carregou antes de firebase-config.js");
}
