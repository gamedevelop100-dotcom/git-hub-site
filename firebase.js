import { initializeApp } from "firebase/app";

const firebaseConfig = {
  apiKey: "AIzaSyCgXpUeMUUbBf_v66AIsmLdsVfcdqREm0U",
  authDomain: "git-hub-site.firebaseapp.com",
  projectId: "git-hub-site",
  storageBucket: "git-hub-site.firebasestorage.app",
  messagingSenderId: "710211246107",
  appId: "1:710211246107:web:bb79e812d53e0afb1200be",
  measurementId: "G-FJP0P94YSQ"
};

export const app = initializeApp(firebaseConfig);