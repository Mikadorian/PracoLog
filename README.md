# PracoLog – wersja na iPhone (aplikacja webowa / PWA)

PracoLog dla pracowników **GPT-ELEKTRO Sp. z o.o.** w wersji na iPhone. Te same funkcje co aplikacja Android
([PracoLog-app](https://github.com/Mikadorian/PracoLog-app)): ewidencja godzin i miejsc pracy, stawki, soboty,
urlopy i L4, święta ustawowe w kalendarzu, wynagrodzenie i dodatki, raport miesięczny, komunikat firmy,
wnioski urlopowe i zgłoszenia nieobecności (DOCX i PDF), podpis pracownika (zdjęcie lub rysowanie),
dane pracodawcy, języki PL/UK, kopia zapasowa.

## Instalacja na iPhonie
1. Otwórz adres aplikacji w **Safari**.
2. Dotknij **Udostępnij** (kwadrat ze strzałką) → **Do ekranu początkowego**.
3. PracoLog uruchamia się jak zwykła aplikacja i działa **bez Internetu**.

Dane są przechowywane tylko na urządzeniu (IndexedDB). Kopia zapasowa (JSON) jest zgodna z aplikacją Android –
dane można przenosić między telefonami.

## Technologia
Vite + Preact + TypeScript, IndexedDB, Service Worker (pełny offline), własny generator DOCX, PDF przez jsPDF
z osadzoną czcionką (polskie znaki). Logika obliczeń jest przeniesiona 1:1 z aplikacji Android.

## Rozwój
```
npm ci
npm run dev        # serwer deweloperski
npm test           # testy jednostkowe (obliczenia, święta, DOCX/PDF, podpis, kopia)
npm run build && npx playwright test   # test end-to-end na profilu iPhone 14
```
Każdy push na `main` uruchamia GitHub Actions: testy jednostkowe, test end-to-end w silniku Safari (WebKit)
na profilu iPhone 14 oraz publikację na GitHub Pages.
