# Fishbowl (iPad PWA)

This repo currently contains the product/functional spec for **Fishbowl**, an offline-capable, pass-and-play party game designed to run as a **web app + installable PWA** on a single iPad.

## Table of Contents
- About
- Spec

## About
Fishbowl is similar to Moniker: players submit words/phrases into a shared “fishbowl”, then two teams play three timed rounds (Describe, Charades, One-word clue) using the same items.

## Spec
See `FISHBOWL_SPEC.md`.

## Hosting

- **Family (primary):** https://auburnvelvet.com/fishbowl/ — static build under nginx on the home server. Redeploy from this machine: `homeserver/scripts/deploy_fishbowl.sh` (in the `clancyred/homeserver` repo).
- **GitHub Pages:** automated deploys to the `gh-pages` branch on push to `main` (see `FISHBOWL_SPEC.md` §14).
