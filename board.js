// Chess Is A Vibe: a playable chess board (click or drag to move), shared by the game pages.
// Move rules come from chess.js; this file only draws the board and handles the mouse/touch.
// Chess pieces: "cburnett" set by Colin M.L. Burnett (https://en.wikipedia.org/wiki/User:Cburnett),
// licensed GPLv2+ (https://www.gnu.org/licenses/gpl-2.0.txt), via Lichess (github.com/lichess-org/lila).
// "Boxwood" is the club's own set (pieces/boxwood/). Other piece sets (chosen in Settings) load from Lichess's
// repository; authors and licences are in PIECE_SETS below. Board pictures: boards/ (see boards/LICENSE.txt).
(function () {
  const PIECES = {
    'bB':'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHN0eWxlPSJjb2xvci1zY2hlbWU6bGlnaHQgb25seSIgd2lkdGg9IjQ1IiBoZWlnaHQ9IjQ1IiB2aWV3Qm94PSIwIDAgNDUgNDUiPjxnIGZpbGw9Im5vbmUiIGZpbGwtcnVsZT0iZXZlbm9kZCIgc3Ryb2tlPSIjMDAwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZS13aWR0aD0iMS41Ij48ZyBmaWxsPSIjMDAwIiBzdHJva2UtbGluZWNhcD0iYnV0dCI+PHBhdGggZD0iTTkgMzZjMy40LTEgMTAuMS40IDEzLjUtMiAzLjQgMi40IDEwLjEgMSAxMy41IDIgMCAwIDEuNi41IDMgMi0uNyAxLTEuNiAxLTMgLjUtMy40LTEtMTAuMS41LTEzLjUtMS0zLjQgMS41LTEwLjEgMC0xMy41IDEtMS40LjUtMi4zLjUtMy0uNSAxLjQtMiAzLTIgMy0yeiIvPjxwYXRoIGQ9Ik0xNSAzMmMyLjUgMi41IDEyLjUgMi41IDE1IDAgLjUtMS41IDAtMiAwLTIgMC0yLjUtMi41LTQtMi41LTQgNS41LTEuNSA2LTExLjUtNS0xNS41LTExIDQtMTAuNSAxNC01IDE1LjUgMCAwLTIuNSAxLjUtMi41IDQgMCAwLS41LjUgMCAyeiIvPjxwYXRoIGQ9Ik0yNSA4YTIuNSAyLjUgMCAxIDEtNSAwIDIuNSAyLjUgMCAxIDEgNSAweiIvPjwvZz48cGF0aCBzdHJva2U9IiNlY2VjZWMiIHN0cm9rZS1saW5lam9pbj0ibWl0ZXIiIGQ9Ik0xNy41IDI2aDEwTTE1IDMwaDE1bS03LjUtMTQuNXY1TTIwIDE4aDUiLz48L2c+PC9zdmc+',
    'bK':'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHN0eWxlPSJjb2xvci1zY2hlbWU6bGlnaHQgb25seSIgdmlld0JveD0iMCAwIDQ1IDQ1Ij48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiIHN0cm9rZT0iIzAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2Utd2lkdGg9IjEuNSI+PHBhdGggc3Ryb2tlLWxpbmVqb2luPSJtaXRlciIgZD0iTTIyLjUgMTEuNlY2Ii8+PHBhdGggZmlsbD0iIzAwMCIgc3Ryb2tlLWxpbmVjYXA9ImJ1dHQiIHN0cm9rZS1saW5lam9pbj0ibWl0ZXIiIGQ9Ik0yMi41IDI1czQuNS03LjUgMy0xMC41YzAgMC0xLTIuNS0zLTIuNXMtMyAyLjUtMyAyLjVjLTEuNSAzIDMgMTAuNSAzIDEwLjUiLz48cGF0aCBmaWxsPSIjMDAwIiBkPSJNMTEuNSAzN2EyMi4zIDIyLjMgMCAwIDAgMjEgMHYtN3M5LTQuNSA2LTEwLjVjLTQtNi41LTEzLjUtMy41LTE2IDRWMjd2LTMuNWMtMy41LTcuNS0xMy0xMC41LTE2LTQtMyA2IDUgMTAgNSAxMHoiLz48cGF0aCBzdHJva2UtbGluZWpvaW49Im1pdGVyIiBkPSJNMjAgOGg1Ii8+PHBhdGggc3Ryb2tlPSIjZWNlY2VjIiBkPSJNMzIgMjkuNXM4LjUtNCA2LTkuN0MzNC4xIDE0IDI1IDE4IDIyLjUgMjQuNnYyLjEtMi4xQzIwIDE4IDkuOSAxNCA3IDE5LjljLTIuNSA1LjYgNC44IDkgNC44IDkiLz48cGF0aCBzdHJva2U9IiNlY2VjZWMiIGQ9Ik0xMS41IDMwYzUuNS0zIDE1LjUtMyAyMSAwbS0yMSAzLjVjNS41LTMgMTUuNS0zIDIxIDBtLTIxIDMuNWM1LjUtMyAxNS41LTMgMjEgMCIvPjwvZz48L3N2Zz4=',
    'bN':'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHN0eWxlPSJjb2xvci1zY2hlbWU6bGlnaHQgb25seSIgd2lkdGg9IjQ1IiBoZWlnaHQ9IjQ1IiB2aWV3Qm94PSIwIDAgNDUgNDUiPjxnIGZpbGw9Im5vbmUiIGZpbGwtcnVsZT0iZXZlbm9kZCIgc3Ryb2tlPSIjMDAwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZS13aWR0aD0iMS41Ij48cGF0aCBmaWxsPSIjMDAwIiBkPSJNMjIgMTBjMTAuNSAxIDE2LjUgOCAxNiAyOUgxNWMwLTkgMTAtNi41IDgtMjEiLz48cGF0aCBmaWxsPSIjMDAwIiBkPSJNMjQgMThjLjM4IDIuOTEtNS41NSA3LjM3LTggOS0zIDItMi44MiA0LjM0LTUgNC0xLjA0LS45NCAxLjQxLTMuMDQgMC0zLTEgMCAuMTkgMS4yMy0xIDItMSAwLTQgMS00LTQgMC0yIDYtMTIgNi0xMnMxLjg5LTEuOSAyLTMuNWMtLjczLTEtLjUtMi0uNS0zIDEtMSAzIDIuNSAzIDIuNWgycy43OC0yIDIuNS0zYzEgMCAxIDMgMSAzIi8+PHBhdGggZmlsbD0iI2VjZWNlYyIgc3Ryb2tlPSIjZWNlY2VjIiBkPSJNOS41IDI1LjVhLjUuNSAwIDEgMS0xIDAgLjUuNSAwIDEgMSAxIDBtNS40My05Ljc1YS41IDEuNSAzMCAxIDEtLjg2LS41LjUgMS41IDMwIDEgMSAuODYuNSIvPjxwYXRoIGZpbGw9IiNlY2VjZWMiIHN0cm9rZT0ibm9uZSIgZD0ibTI0LjU1IDEwLjQtLjQ1IDEuNDUuNS4xNWMzLjE1IDEgNS42NSAyLjQ5IDcuOSA2Ljc1UzM1Ljc1IDI5LjA2IDM1LjI1IDM5bC0uMDUuNWgyLjI1bC4wNS0uNWMuNS0xMC4wNi0uODgtMTYuODUtMy4yNS0yMS4zNHMtNS43OS02LjY0LTkuMTktNy4xNnoiLz48L2c+PC9zdmc+',
    'bP':'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHN0eWxlPSJjb2xvci1zY2hlbWU6bGlnaHQgb25seSIgd2lkdGg9IjQ1IiBoZWlnaHQ9IjQ1IiB2aWV3Qm94PSIwIDAgNDUgNDUiPjxwYXRoIHN0cm9rZT0iIzAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2Utd2lkdGg9IjEuNSIgZD0iTTIyLjUgOWE0IDQgMCAwIDAtMy4yMiA2LjM4IDYuNDggNi40OCAwIDAgMC0uODcgMTAuNjVjLTMgMS4wNi03LjQxIDUuNTUtNy40MSAxMy40N2gyM2MwLTcuOTItNC40MS0xMi40MS03LjQxLTEzLjQ3YTYuNDYgNi40NiAwIDAgMC0uODctMTAuNjVBNC4wMSA0LjAxIDAgMCAwIDIyLjUgOXoiLz48L3N2Zz4=',
    'bQ':'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHN0eWxlPSJjb2xvci1zY2hlbWU6bGlnaHQgb25seSIgd2lkdGg9IjQ1IiBoZWlnaHQ9IjQ1IiB2aWV3Qm94PSIwIDAgNDUgNDUiPjxnIGZpbGwtcnVsZT0iZXZlbm9kZCIgc3Ryb2tlPSIjMDAwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZS13aWR0aD0iMS41Ij48ZyBzdHJva2U9Im5vbmUiPjxjaXJjbGUgY3g9IjYiIGN5PSIxMiIgcj0iMi43NSIvPjxjaXJjbGUgY3g9IjE0IiBjeT0iOSIgcj0iMi43NSIvPjxjaXJjbGUgY3g9IjIyLjUiIGN5PSI4IiByPSIyLjc1Ii8+PGNpcmNsZSBjeD0iMzEiIGN5PSI5IiByPSIyLjc1Ii8+PGNpcmNsZSBjeD0iMzkiIGN5PSIxMiIgcj0iMi43NSIvPjwvZz48cGF0aCBzdHJva2UtbGluZWNhcD0iYnV0dCIgZD0iTTkgMjZjOC41LTEuNSAyMS0xLjUgMjcgMGwyLjUtMTIuNUwzMSAyNWwtLjMtMTQuMS01LjIgMTMuNi0zLTE0LjUtMyAxNC41LTUuMi0xMy42TDE0IDI1IDYuNSAxMy41eiIvPjxwYXRoIHN0cm9rZS1saW5lY2FwPSJidXR0IiBkPSJNOSAyNmMwIDIgMS41IDIgMi41IDQgMSAxLjUgMSAxIC41IDMuNS0xLjUgMS0xLjUgMi41LTEuNSAyLjUtMS41IDEuNS41IDIuNS41IDIuNSA2LjUgMSAxNi41IDEgMjMgMCAwIDAgMS41LTEgMC0yLjUgMCAwIC41LTEuNS0xLTIuNS0uNS0yLjUtLjUtMiAuNS0zLjUgMS0yIDIuNS0yIDIuNS00LTguNS0xLjUtMTguNS0xLjUtMjcgMHoiLz48cGF0aCBmaWxsPSJub25lIiBzdHJva2UtbGluZWNhcD0iYnV0dCIgZD0iTTExIDM4LjVhMzUgMzUgMSAwIDAgMjMgMCIvPjxwYXRoIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2VjZWNlYyIgZD0iTTExIDI5YTM1IDM1IDEgMCAxIDIzIDBtLTIxLjUgMi41aDIwbS0yMSAzYTM1IDM1IDEgMCAwIDIyIDBtLTIzIDNhMzUgMzUgMSAwIDAgMjQgMCIvPjwvZz48L3N2Zz4=',
    'bR':'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHN0eWxlPSJjb2xvci1zY2hlbWU6bGlnaHQgb25seSIgd2lkdGg9IjQ1IiBoZWlnaHQ9IjQ1IiB2aWV3Qm94PSIwIDAgNDUgNDUiPjxnIGZpbGwtcnVsZT0iZXZlbm9kZCIgc3Ryb2tlPSIjMDAwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZS13aWR0aD0iMS41Ij48cGF0aCBzdHJva2UtbGluZWNhcD0iYnV0dCIgZD0iTTkgMzloMjd2LTNIOXptMy41LTcgMS41LTIuNWgxN2wxLjUgMi41em0tLjUgNHYtNGgyMXY0eiIvPjxwYXRoIHN0cm9rZS1saW5lY2FwPSJidXR0IiBzdHJva2UtbGluZWpvaW49Im1pdGVyIiBkPSJNMTQgMjkuNXYtMTNoMTd2MTN6Ii8+PHBhdGggc3Ryb2tlLWxpbmVjYXA9ImJ1dHQiIGQ9Ik0xNCAxNi41IDExIDE0aDIzbC0zIDIuNXpNMTEgMTRWOWg0djJoNVY5aDV2Mmg1VjloNHY1eiIvPjxwYXRoIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2VjZWNlYyIgc3Ryb2tlLWxpbmVqb2luPSJtaXRlciIgc3Ryb2tlLXdpZHRoPSIxIiBkPSJNMTIgMzUuNWgyMW0tMjAtNGgxOW0tMTgtMmgxN20tMTctMTNoMTdNMTEgMTRoMjMiLz48L2c+PC9zdmc+',
    'wB':'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHN0eWxlPSJjb2xvci1zY2hlbWU6bGlnaHQgb25seSIgd2lkdGg9IjQ1IiBoZWlnaHQ9IjQ1IiB2aWV3Qm94PSIwIDAgNDUgNDUiPjxnIGZpbGw9Im5vbmUiIGZpbGwtcnVsZT0iZXZlbm9kZCIgc3Ryb2tlPSIjMDAwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZS13aWR0aD0iMS41Ij48ZyBmaWxsPSIjZmZmIiBzdHJva2UtbGluZWNhcD0iYnV0dCI+PHBhdGggZD0iTTkgMzZjMy4zOS0uOTcgMTAuMTEuNDMgMTMuNS0yIDMuMzkgMi40MyAxMC4xMSAxLjAzIDEzLjUgMiAwIDAgMS42NS41NCAzIDItLjY4Ljk3LTEuNjUuOTktMyAuNS0zLjM5LS45Ny0xMC4xMS40Ni0xMy41LTEtMy4zOSAxLjQ2LTEwLjExLjAzLTEzLjUgMS0xLjM1LjQ5LTIuMzIuNDctMy0uNSAxLjM1LTEuOTQgMy0yIDMtMnoiLz48cGF0aCBkPSJNMTUgMzJjMi41IDIuNSAxMi41IDIuNSAxNSAwIC41LTEuNSAwLTIgMC0yIDAtMi41LTIuNS00LTIuNS00IDUuNS0xLjUgNi0xMS41LTUtMTUuNS0xMSA0LTEwLjUgMTQtNSAxNS41IDAgMC0yLjUgMS41LTIuNSA0IDAgMC0uNS41IDAgMnoiLz48cGF0aCBkPSJNMjUgOGEyLjUgMi41IDAgMSAxLTUgMCAyLjUgMi41IDAgMSAxIDUgMHoiLz48L2c+PHBhdGggc3Ryb2tlLWxpbmVqb2luPSJtaXRlciIgZD0iTTE3LjUgMjZoMTBNMTUgMzBoMTVtLTcuNS0xNC41djVNMjAgMThoNSIvPjwvZz48L3N2Zz4=',
    'wK':'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHN0eWxlPSJjb2xvci1zY2hlbWU6bGlnaHQgb25seSIgdmlld0JveD0iMCAwIDQ1IDQ1Ij48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiIHN0cm9rZT0iIzAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2Utd2lkdGg9IjEuNSI+PHBhdGggc3Ryb2tlLWxpbmVqb2luPSJtaXRlciIgZD0iTTIyLjUgMTEuNjNWNk0yMCA4aDUiLz48cGF0aCBmaWxsPSIjZmZmIiBzdHJva2UtbGluZWNhcD0iYnV0dCIgc3Ryb2tlLWxpbmVqb2luPSJtaXRlciIgZD0iTTIyLjUgMjVzNC41LTcuNSAzLTEwLjVjMCAwLTEtMi41LTMtMi41cy0zIDIuNS0zIDIuNWMtMS41IDMgMyAxMC41IDMgMTAuNSIvPjxwYXRoIGZpbGw9IiNmZmYiIGQ9Ik0xMS41IDM3YzUuNSAzLjUgMTUuNSAzLjUgMjEgMHYtN3M5LTQuNSA2LTEwLjVjLTQtNi41LTEzLjUtMy41LTE2IDRWMjd2LTMuNWMtMy41LTcuNS0xMy0xMC41LTE2LTQtMyA2IDUgMTAgNSAxMHoiLz48cGF0aCBkPSJNMTEuNSAzMGM1LjUtMyAxNS41LTMgMjEgMG0tMjEgMy41YzUuNS0zIDE1LjUtMyAyMSAwbS0yMSAzLjVjNS41LTMgMTUuNS0zIDIxIDAiLz48L2c+PC9zdmc+',
    'wN':'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHN0eWxlPSJjb2xvci1zY2hlbWU6bGlnaHQgb25seSIgd2lkdGg9IjQ1IiBoZWlnaHQ9IjQ1IiB2aWV3Qm94PSIwIDAgNDUgNDUiPjxnIGZpbGw9Im5vbmUiIGZpbGwtcnVsZT0iZXZlbm9kZCIgc3Ryb2tlPSIjMDAwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZS13aWR0aD0iMS41Ij48cGF0aCBmaWxsPSIjZmZmIiBkPSJNMjIgMTBjMTAuNSAxIDE2LjUgOCAxNiAyOUgxNWMwLTkgMTAtNi41IDgtMjEiLz48cGF0aCBmaWxsPSIjZmZmIiBkPSJNMjQgMThjLjM4IDIuOTEtNS41NSA3LjM3LTggOS0zIDItMi44MiA0LjM0LTUgNC0xLjA0Mi0uOTQgMS40MS0zLjA0IDAtMy0xIDAgLjE5IDEuMjMtMSAyLTEgMC00LjAwMyAxLTQtNCAwLTIgNi0xMiA2LTEyczEuODktMS45IDItMy41Yy0uNzMtLjk5NC0uNS0yLS41LTMgMS0xIDMgMi41IDMgMi41aDJzLjc4LTEuOTkyIDIuNS0zYzEgMCAxIDMgMSAzIi8+PHBhdGggZmlsbD0iIzAwMCIgZD0iTTkuNSAyNS41YS41LjUgMCAxIDEtMSAwIC41LjUgMCAxIDEgMSAwbTUuNDMzLTkuNzVhLjUgMS41IDMwIDEgMS0uODY2LS41LjUgMS41IDMwIDEgMSAuODY2LjUiLz48L2c+PC9zdmc+',
    'wP':'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHN0eWxlPSJjb2xvci1zY2hlbWU6bGlnaHQgb25seSIgd2lkdGg9IjQ1IiBoZWlnaHQ9IjQ1IiB2aWV3Qm94PSIwIDAgNDUgNDUiPjxwYXRoIGZpbGw9IiNmZmYiIHN0cm9rZT0iIzAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2Utd2lkdGg9IjEuNSIgZD0iTTIyLjUgOWMtMi4yMSAwLTQgMS43OS00IDQgMCAuODkuMjkgMS43MS43OCAyLjM4QzE3LjMzIDE2LjUgMTYgMTguNTkgMTYgMjFjMCAyLjAzLjk0IDMuODQgMi40MSA1LjAzLTMgMS4wNi03LjQxIDUuNTUtNy40MSAxMy40N2gyM2MwLTcuOTItNC40MS0xMi40MS03LjQxLTEzLjQ3IDEuNDctMS4xOSAyLjQxLTMgMi40MS01LjAzIDAtMi40MS0xLjMzLTQuNS0zLjI4LTUuNjIuNDktLjY3Ljc4LTEuNDkuNzgtMi4zOCAwLTIuMjEtMS43OS00LTQtNHoiLz48L3N2Zz4=',
    'wQ':'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHN0eWxlPSJjb2xvci1zY2hlbWU6bGlnaHQgb25seSIgd2lkdGg9IjQ1IiBoZWlnaHQ9IjQ1IiB2aWV3Qm94PSIwIDAgNDUgNDUiPjxnIGZpbGw9IiNmZmYiIGZpbGwtcnVsZT0iZXZlbm9kZCIgc3Ryb2tlPSIjMDAwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZS13aWR0aD0iMS41Ij48cGF0aCBkPSJNOCAxMmEyIDIgMCAxIDEtNCAwIDIgMiAwIDEgMSA0IDBtMTYuNS00LjVhMiAyIDAgMSAxLTQgMCAyIDIgMCAxIDEgNCAwTTQxIDEyYTIgMiAwIDEgMS00IDAgMiAyIDAgMSAxIDQgME0xNiA4LjVhMiAyIDAgMSAxLTQgMCAyIDIgMCAxIDEgNCAwTTMzIDlhMiAyIDAgMSAxLTQgMCAyIDIgMCAxIDEgNCAwIi8+PHBhdGggc3Ryb2tlLWxpbmVjYXA9ImJ1dHQiIGQ9Ik05IDI2YzguNS0xLjUgMjEtMS41IDI3IDBsMi0xMi03IDExVjExbC01LjUgMTMuNS0zLTE1LTMgMTUtNS41LTE0VjI1TDcgMTR6Ii8+PHBhdGggc3Ryb2tlLWxpbmVjYXA9ImJ1dHQiIGQ9Ik05IDI2YzAgMiAxLjUgMiAyLjUgNCAxIDEuNSAxIDEgLjUgMy41LTEuNSAxLTEuNSAyLjUtMS41IDIuNS0xLjUgMS41LjUgMi41LjUgMi41IDYuNSAxIDE2LjUgMSAyMyAwIDAgMCAxLjUtMSAwLTIuNSAwIDAgLjUtMS41LTEtMi41LS41LTIuNS0uNS0yIC41LTMuNSAxLTIgMi41LTIgMi41LTQtOC41LTEuNS0xOC41LTEuNS0yNyAweiIvPjxwYXRoIGZpbGw9Im5vbmUiIGQ9Ik0xMS41IDMwYzMuNS0xIDE4LjUtMSAyMiAwTTEyIDMzLjVjNi0xIDE1LTEgMjEgMCIvPjwvZz48L3N2Zz4=',
    'wR':'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHN0eWxlPSJjb2xvci1zY2hlbWU6bGlnaHQgb25seSIgd2lkdGg9IjQ1IiBoZWlnaHQ9IjQ1IiB2aWV3Qm94PSIwIDAgNDUgNDUiPjxnIGZpbGw9IiNmZmYiIGZpbGwtcnVsZT0iZXZlbm9kZCIgc3Ryb2tlPSIjMDAwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZS13aWR0aD0iMS41Ij48cGF0aCBzdHJva2UtbGluZWNhcD0iYnV0dCIgZD0iTTkgMzloMjd2LTNIOXptMy0zdi00aDIxdjR6bS0xLTIyVjloNHYyaDVWOWg1djJoNVY5aDR2NSIvPjxwYXRoIGQ9Im0zNCAxNC0zIDNIMTRsLTMtMyIvPjxwYXRoIHN0cm9rZS1saW5lY2FwPSJidXR0IiBzdHJva2UtbGluZWpvaW49Im1pdGVyIiBkPSJNMzEgMTd2MTIuNUgxNFYxNyIvPjxwYXRoIGQ9Im0zMSAyOS41IDEuNSAyLjVoLTIwbDEuNS0yLjUiLz48cGF0aCBmaWxsPSJub25lIiBzdHJva2UtbGluZWpvaW49Im1pdGVyIiBkPSJNMTEgMTRoMjMiLz48L2c+PC9zdmc+'
  };
  const FILES = 'abcdefgh';

  // ---------- Board colours, piece sets and other look-and-feel settings ----------
  // Stored in this browser (localStorage "boardPrefs") and, for members, in their account.
  // img: a picture of a whole board, a8 in the corner. l and d are then its average colours, for small boards and the readable letters
  const BOARD_THEMES = {
    sand:     { label: 'Sand', l: '#d6d0c4', d: '#8e8574' },
    wood:     { label: 'Light wood', l: '#efd8b4', d: '#b3865f' },
    oak:      { label: 'Oak', l: '#c4a470', d: '#7e5533', img: '/boards/oak.jpg', by: 'the Lichess authors and pirouetti', license: 'AGPLv3+' },
    walnut:   { label: 'Walnut', l: '#d8b48a', d: '#7d5232', grain: true },
    meadow:   { label: 'Meadow', l: '#e8ebd0', d: '#6f8f4e' },
    mint:     { label: 'Mint', l: '#e4f1e8', d: '#7aac8b' },
    glacier:  { label: 'Glacier', l: '#e6eef2', d: '#7d9db5' },
    harbor:   { label: 'Harbor', l: '#dee3e6', d: '#8ca2ad' },
    ocean:    { label: 'Ocean', l: '#d3e5f5', d: '#4f86c6' },
    tiles:    { label: 'Blue tiles', l: '#f3d5b7', d: '#4a7bb0', img: '/boards/blue-tiles.svg' },
    lavender: { label: 'Lavender', l: '#efebf6', d: '#8c78b8' },
    blossom:  { label: 'Blossom', l: '#f6eeec', d: '#df8a96' },
    amber:    { label: 'Amber', l: '#f5e6c8', d: '#c9822b' },
    stone:    { label: 'Stone', l: '#c9c9c4', d: '#7c7c78', grain: true },
    newsprint:{ label: 'Newsprint', l: '#f0f0ec', d: '#b5b5ae' },
    slate:    { label: 'Slate', l: '#6b7480', d: '#3a414b' },
    midnight: { label: 'Midnight', l: '#3d4654', d: '#1f252e' }
  };
  // Free piece sets from Lichess (each set's author and licence are listed with it)
  const PIECE_CDN = 'https://cdn.jsdelivr.net/gh/lichess-org/lila@master/public/piece/';
  const PIECE_RAW = 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/';
  // "local" sets are this site's own pictures, in pieces/<set>/ (WebP, 256×256, transparent)
  const PIECE_SETS = {
    boxwood:    { label: 'Boxwood', by: 'Chess Is A Vibe', license: '© Chess Is A Vibe', local: 'webp' },
    cburnett:   { label: 'Classic', by: 'Colin M.L. Burnett', license: 'GPLv2+' },
    merida:     { label: 'Merida', by: 'Armando Hernandez Marroquin', license: 'GPLv2+' },
    staunty:    { label: 'Staunty', by: 'sadsnake1', license: 'CC BY-NC-SA 4.0' },
    maestro:    { label: 'Maestro', by: 'sadsnake1', license: 'CC BY-NC-SA 4.0' },
    chessnut:   { label: 'Chessnut', by: 'Alexis Luengas', license: 'Apache 2.0' },
    mpchess:    { label: 'MPChess', by: 'Maxime Chupin', license: 'GPLv3+' },
    fantasy:    { label: 'Fantasy', by: 'Maurizio Monge', license: 'MIT' },
    spatial:    { label: 'Spatial', by: 'Maurizio Monge', license: 'MIT' },
    celtic:     { label: 'Celtic', by: 'Maurizio Monge', license: 'MIT' },
    rhosgfx:    { label: 'Rhos', by: 'RhosGFX', license: 'CC0' },
    'kiwen-suwi': { label: 'Kiwen', by: 'neverRare', license: 'CC BY 4.0' },
    firi:       { label: 'Firi', by: 'James Faure', license: 'CC BY 4.0' },
    pirouetti:  { label: 'Pirouetti', by: 'pirouetti', license: 'AGPLv3+' },
    pixel:      { label: 'Pixel', by: 'therealqtpi', license: 'AGPLv3+' },
    shapes:     { label: 'Shapes', by: 'flugsio', license: 'CC BY-SA 4.0' },
    letter:     { label: 'Letters', by: 'usolando', license: 'AGPLv3+' }
  };
  const DEFAULT_PREFS = { get board() { return window.newHere && newHere() ? 'oak' : 'sand'; }, pieces: 'cburnett', coords: true, legal: true, highlight: true, autoQueen: false, confirmResign: true, premove: true, premoveColor: 'blue', site: '' };   // site: the site's colour, '' for orange or the dark squares' colour
  // The two squares of a premove: a colour of their own, so they never look like the last move
  const PREMOVE_COLORS = { blue: { label: 'Blue', c: '#2f7de0' }, violet: { label: 'Violet', c: '#8a55dc' }, pink: { label: 'Pink', c: '#d9488f' }, green: { label: 'Green', c: '#3c9a3f' }, grey: { label: 'Grey', c: '#59636f' } };
  function getBoardPrefs() {
    let p = {}; try { p = JSON.parse(localStorage.getItem('boardPrefs') || '{}') || {}; } catch {}
    const out = { ...DEFAULT_PREFS, ...p };
    if (!BOARD_THEMES[out.board]) out.board = DEFAULT_PREFS.board;
    if (!PIECE_SETS[out.pieces]) out.pieces = DEFAULT_PREFS.pieces;
    if (!PREMOVE_COLORS[out.premoveColor]) out.premoveColor = DEFAULT_PREFS.premoveColor;
    return out;
  }
  function pieceSrc(code, set) {
    set = set || getBoardPrefs().pieces;
    if (set === 'cburnett') return PIECES[code];
    const s = PIECE_SETS[set];
    return s && s.local ? 'pieces/' + set + '/' + code + '.' + s.local : PIECE_CDN + set + '/' + code + '.svg';
  }
  // If the CDN refuses a piece picture, load it straight from GitHub
  window.cbPieceFallback = img => { img.onerror = null; img.src = img.src.replace(PIECE_CDN, PIECE_RAW); };
  function pieceImg(code, cls, set) {
    const src = pieceSrc(code, set);
    return `<img${cls ? ` class="${cls}"` : ''} src="${src}" alt="" draggable="false"${src.startsWith(PIECE_CDN) ? ' onerror="cbPieceFallback(this)"' : ''}>`;
  }
  // Square colours as CSS variables; on/off settings as classes on <html>
  // The letters and numbers at the edge: the other square's colour, made lighter or darker until it can be read (5 to 1)
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const apart = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  function coordColor(square, other) {
    const s = rgb(square), o = rgb(other);
    for (let k = 0; k <= 100; k += 4) for (const end of lum(o) > lum(s) ? [255, 0] : [0, 255]) {
      const c = o.map(v => Math.round(v + (end - v) * k / 100)); if (apart(c, s) >= 5) return `rgb(${c})`;
    }
    return lum(s) > .18 ? '#000' : '#fff';
  }
  const COORDS = {};
  const coordColors = t => COORDS[t.l + t.d] ||= { l: coordColor(t.l, t.d), d: coordColor(t.d, t.l) };
  window.coordColors = coordColors;
  function themeVars(t) {
    const grain = c => `repeating-linear-gradient(100deg, rgba(0,0,0,.05) 0 2px, transparent 2px 7px), linear-gradient(160deg, rgba(255,255,255,.08), rgba(0,0,0,.08))`;
    const co = coordColors(t);
    return { '--sq-l': t.l, '--sq-d': t.d, '--co-l': co.l, '--co-d': co.d, '--sq-img': t.grain ? grain() : 'none',
      // A picture lies under the whole board and the squares are see-through (its two colours show until it has loaded)
      '--bd': t.img ? `url(${t.img}) 0 0/100% 100%, repeating-conic-gradient(${t.d} 0 25%, ${t.l} 0 50%) 0 0/25% 25%` : 'none', '--sq-cl': t.img ? 'transparent' : 'initial' };
  }
  // One square drawn on its own (column and row from the top left): its colour, or its piece of the picture
  const squareCSS = (t, col, row) => t.img ? `url(${t.img}) ${col / 7 * 100}% ${row / 7 * 100}%/800% 800%` : (col + row) % 2 ? t.d : t.l;
  const ALL_BOARDS = new Set();
  function applyBoardPrefs(p) {
    p = p || getBoardPrefs();
    const root = document.documentElement, vars = themeVars(BOARD_THEMES[p.board]);
    for (const k in vars) root.style.setProperty(k, vars[k]);
    root.style.setProperty('--pre', PREMOVE_COLORS[p.premoveColor].c);
    root.classList.toggle('cb-no-coords', !p.coords); root.classList.toggle('cb-pic', !!BOARD_THEMES[p.board].img);
    root.classList.toggle('cb-no-legal', !p.legal);
    root.classList.toggle('cb-no-highlight', !p.highlight);
    if (window.siteColor) siteColor(p.site ? BOARD_THEMES[p.board].d : '');
    ALL_BOARDS.forEach(b => { if (!p.premove) b.clearPremove('off'); if (b.el.isConnected) b.render(); else ALL_BOARDS.delete(b); });
  }
  function setBoardPrefs(p) {
    const n = { ...getBoardPrefs(), ...p }; n.site = n.site ? BOARD_THEMES[n.board].d : '';   // the colour itself, so pages without this file know it too
    localStorage.setItem('boardPrefs', JSON.stringify(n)); applyBoardPrefs();
  }
  applyBoardPrefs();
  window.addEventListener('storage', e => { if (e.key === 'boardPrefs') applyBoardPrefs(); });

  // ---------- Resize the board: drag its bottom-right corner (every full-size board; one size for all) ----------
  const SIZE_KEY = 'boardSize', MIN = 420, root = document.documentElement;
  const applySize = px => px ? root.style.setProperty('--bsize', px + 'px') : root.style.removeProperty('--bsize');
  const saveSize = px => { try { px ? localStorage.setItem(SIZE_KEY, px) : localStorage.removeItem(SIZE_KEY); } catch {} };
  const savedSize = () => Math.round(+localStorage.getItem(SIZE_KEY)) || 0;
  applySize(savedSize());
  window.addEventListener('accountsync', e => { if (e.detail.includes('boardSize')) applySize(savedSize()); });
  function addResize(boardEl) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'cb-resize';
    btn.title = 'Drag to resize the board. Double-click for full size.';
    btn.setAttribute('aria-label', 'Resize the board: use the arrow keys, or Enter for full size');
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11V5h6M19 13v6h-6M5 5l5 5M19 19l-5-5"/></svg>';
    // The button hangs off a box that is exactly the size of the board
    let box = boardEl.parentElement;
    if (!box.matches('.gx-board, .rv-board, .pg-board')) { box = document.createElement('div'); boardEl.replaceWith(box); box.appendChild(boardEl); }
    box.classList.add('cb-box'); box.appendChild(btn);
    const width = () => boardEl.getBoundingClientRect().width;
    // The biggest board that fits this window
    const fit = () => { const v = root.style.getPropertyValue('--bsize'); applySize(0); const w = width(); if (v) root.style.setProperty('--bsize', v); return w; };
    // How far the corner moves when the board grows by one: a half where the board grows around its middle, else one
    const pace = () => { const v = root.style.getPropertyValue('--bsize'), a = boardEl.getBoundingClientRect(); applySize(Math.round(a.width) - 40); const z = boardEl.getBoundingClientRect(), d = a.width - z.width;
      v ? root.style.setProperty('--bsize', v) : applySize(0); return d > 10 ? Math.min(1, Math.max(.5, (a.right - z.right) / d)) : 1; };
    let from = null;
    // At (or past) the biggest size, forget the number so the board keeps filling the window
    const resize = (px, max) => { px = Math.max(MIN, Math.round(px)); let s = px >= max - 4 ? 0 : px; applySize(s);
      // Next to an evaluation bar the board gets a little less than the size set: make up the difference
      if (s) { const short = Math.round(px - width()); if (short > 0) applySize(s += short); }
      return s; };
    btn.addEventListener('pointerdown', e => {
      if (e.button) return;
      e.preventDefault(); btn.setPointerCapture(e.pointerId);
      from = { x: e.clientX, y: e.clientY, w: width(), max: fit(), pace: pace(), size: savedSize() };
      root.classList.add('cb-resizing');
    });
    btn.addEventListener('pointermove', e => {
      if (!from) return;
      const dx = (e.clientX - from.x) / from.pace, dy = e.clientY - from.y;
      from.size = resize(from.w + (Math.abs(dx) > Math.abs(dy) ? dx : dy), from.max);
    });
    const done = () => { if (!from) return; saveSize(from.size); from = null; root.classList.remove('cb-resizing'); };
    btn.addEventListener('pointerup', done);
    btn.addEventListener('pointercancel', done);
    btn.addEventListener('dblclick', () => { applySize(0); saveSize(0); });
    btn.addEventListener('keydown', e => {
      const d = { ArrowRight: 20, ArrowDown: 20, ArrowLeft: -20, ArrowUp: -20 }[e.key];
      if (d) saveSize(resize(width() + d, fit()));
      else if (e.key === 'Enter') { applySize(0); saveSize(0); }
      else return;
      e.preventDefault(); e.stopPropagation();   // the arrow keys also step through the moves
    });
  }
  // The two icons at the end of a game (drawn for this site)
  const FALLEN = '<circle cx="10" cy="10" r="10" fill="#d8342c"/><path class="ce-king" d="M9.350 3.300h1.300v1.150h1.150v1.250h-1.150v1.100c.5.150.850.500 1 .950.650-.500 1.600-.550 2.250-.100.950.650 1.100 1.950.350 2.950l-1.500 1.900H7.250l-1.500-1.900C5 9.600 5.150 8.300 6.100 7.650c.650-.450 1.600-.400 2.250.100.150-.450.500-.800 1-.950V5.700H8.200V4.450h1.150zM7.150 13.200h5.700l.550 1.800H6.600z" fill="#1b1414"/>';
  const CROWN = '<circle class="ce-ring" cx="10" cy="10" r="9.4" fill="none" stroke="#7fd069" stroke-width="1.1"/><circle cx="10" cy="10" r="10" fill="#5fae4b"/><path class="ce-crown" d="M5.400 13.900 4.500 7.300l3.150 2.450L10 5.600l2.350 4.150L15.500 7.300l-.900 6.600z" fill="#fff" stroke="#fff" stroke-width=".7" stroke-linejoin="round"/>';

  class Board {
    // opts: { orientation, canMove(color) -> bool, legal(square) -> verbose moves, onMove({from,to,promotion}), pieces (set, for previews) }
    // Game pages also give: canPremove(color) -> bool (the opponent is thinking), onPremove(premove or null, why), keys (play with the keyboard)
    constructor(el, opts) {
      this.el = el; this.opts = opts;
      this.orientation = opts.orientation || 'white';
      this.sel = null; this.last = null; this.drag = null; this.chess = null;
      this.shapes = []; this.draw = null;   // right-click arrows and highlighted squares
      this.pre = null;                      // the premove waiting for the opponent, one at most: { from, to, promotion, color, ply }
      el.classList.add('cb');
      ALL_BOARDS.add(this);
      if (el.id === 'board' && el.closest('.game, .pg')) addResize(el);
      el.addEventListener('pointerdown', e => this.down(e));
      window.addEventListener('pointermove', e => this.move(e));
      window.addEventListener('pointerup', e => this.up(e));
      window.addEventListener('pointercancel', () => { const d = this.drag; this.drag = null; if (d && d.ghost) { d.ghost.remove(); this.render(); } });
      el.addEventListener('contextmenu', e => e.preventDefault());
      if (opts.canPremove) document.addEventListener('keydown', e => { if (e.key === 'Escape') this.clearPremove('cancelled'); });
      if (opts.keys) this.useKeys();
    }
    set(chess, last) {
      // A new move clears the drawn arrows (like the big chess sites)
      const key = l => l ? l.from + l.to : '';
      if (key(last) !== key(this.last) || (chess && this.chess && chess.fen() !== this.chess.fen())) this.shapes = [];
      // While you are choosing a premove the opponent may move: the piece you hold and an open promotion choice stay as they are.
      // The same when the position is only drawn again (in Game Review, when new grades arrive)
      const fen = chess && chess.fen(), keep = this.opts.canPremove || fen === this.drawn; this.drawn = fen;
      const was = keep && this.sel, p = was && chess.get(was), box = keep && this.el.querySelector('.cb-promo');
      this.chess = chess; this.last = last || null; this.sel = p && this.usable(p.color) ? was : null; this.render();
      if (box && this.usable(box.dataset.color)) this.el.appendChild(box);
    }

    // ---------- Premoves: a move chosen while the opponent is thinking, played the moment it is your turn if it is legal then ----------
    premovable(color) { return !!this.opts.canPremove && getBoardPrefs().premove && !!this.opts.canPremove(color); }
    usable(color) { return !!(this.opts.canMove && this.opts.canMove(color)) || this.premovable(color); }
    // Where the piece on this square can go: legal moves on your turn, otherwise every square a premove may aim at
    targets(sq) { const p = this.chess.get(sq); return p && this.premovable(p.color) ? this.preTargets(sq) : this.legal(sq); }
    // How the piece moves, whatever stands in the way now: the opponent's move may open the line. A square with a piece of your own
    // counts only if the opponent can take there (you are taking back)
    preTargets(sq) {
      const c = this.chess, p = c.get(sq); if (!p) return [];
      const f = FILES.indexOf(sq[0]), r = +sq[1], up = p.color === 'w' ? 1 : -1, out = [];
      const taken = new Set(c.moves({ verbose: true }).filter(m => m.captured).map(m => m.to));
      const own = to => { const q = c.get(to); return !!q && q.color === p.color; };
      const add = (x, y, push) => {
        if (x < 0 || x > 7 || y < 1 || y > 8) return; const to = FILES[x] + y;
        if (!own(to) || (taken.has(to) && !push)) out.push({ from: sq, to, color: p.color, ...(p.type === 'p' && (y === 1 || y === 8) ? { promotion: 'q' } : {}) });
      };
      const line = dirs => { for (const [x, y] of dirs) for (let n = 1; n < 8; n++) add(f + x * n, r + y * n); };
      const straight = [[1, 0], [-1, 0], [0, 1], [0, -1]], slant = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
      if (p.type === 'p') {
        add(f, r + up, true); if (r === (up > 0 ? 2 : 7) && !own(FILES[f] + (r + up))) add(f, r + 2 * up, true);
        add(f - 1, r + up); add(f + 1, r + up);
      } else if (p.type === 'n') for (const [x, y] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) add(f + x, r + y);
      else if (p.type === 'k') {
        for (const [x, y] of [...straight, ...slant]) add(f + x, r + y);
        const can = c.fen().split(' ')[2], free = files => ![...files].some(x => own(x + r));
        // Chess960: onto the rook, or where the king will stand
        if (r === (up > 0 ? 1 : 8)) for (const ch of can) {
          const x = 'abcdefgh'.indexOf(ch.toLowerCase()); if (x < 0 || (ch < 'a') !== (up > 0)) continue;
          const k = x > f ? 6 : 2, to = x > f ? 5 : 3, lo = Math.min(f, x, k, to), hi = Math.max(f, x, k, to);
          const need = n => (n >= Math.min(f, k) && n <= Math.max(f, k)) || (n >= Math.min(x, to) && n <= Math.max(x, to));
          let clear = true; for (let n = lo; n <= hi; n++) if (need(n) && n !== f && n !== x && own(FILES[n] + r)) clear = false;
          if (clear) for (const n of Math.abs(k - f) > 1 && k !== x ? [x, k] : [x]) out.push({ from: sq, to: FILES[n] + r, color: p.color });
        }
        if (sq === (up > 0 ? 'e1' : 'e8')) { if (can.includes(up > 0 ? 'K' : 'k') && free('fg')) add(6, r); if (can.includes(up > 0 ? 'Q' : 'q') && free('bcd')) add(2, r); }
      }
      if ('rq'.includes(p.type)) line(straight);
      if ('bq'.includes(p.type)) line(slant);
      return out;
    }
    setPremove(m, color) {
      this.pre = { from: m.from, to: m.to, promotion: m.promotion, color, ply: this.chess.history().length - (this.chess.turn() === color ? 1 : 0) };   // your turn already: your last move is still being saved
      this.sel = null; this.render();
      if (this.opts.onPremove) this.opts.onPremove(this.pre);
    }
    clearPremove(why) {
      if (!this.pre) return; this.pre = null; this.render();
      if (this.opts.onPremove) this.opts.onPremove(null, why);
    }
    // For the page, right after the opponent's move: the premove if it is legal now, otherwise null. It is forgotten before
    // it is handed over, so it can't be played twice, however often the page asks
    takePremove() {
      const m = this.pre; if (!m) return null;
      const n = this.chess.history().length; if (n === m.ply) return null;   // still waiting
      this.pre = null;
      const p = this.chess.get(m.from);
      const ok = n === m.ply + 1 && p && p.color === m.color && this.opts.canMove(m.color) &&
        this.legal(m.from).some(x => x.to === m.to && (x.promotion || '') === (m.promotion || ''));
      if (!ok) this.render();
      if (this.opts.onPremove) this.opts.onPremove(null, ok ? 'played' : 'illegal');
      return ok ? { from: m.from, to: m.to, promotion: m.promotion } : null;
    }
    clearShapes() { this.shapes = []; this.drawShapes(); }
    setOrientation(o) { this.orientation = o; this.render(); }
    flip() { this.setOrientation(this.orientation === 'white' ? 'black' : 'white'); }
    // Castling in Chess960 is the king moving onto its rook (chess960.js). Putting the king where it will stand works too
    legal(sq) {
      const l = this.opts.legal ? this.opts.legal(sq) : [];
      const more = l.filter(m => m.castle && m.castle.king[1] !== m.to && Math.abs(m.castle.king[0].charCodeAt(0) - m.castle.king[1].charCodeAt(0)) > 1);
      return more.length ? l.concat(more.map(m => ({ ...m, to: m.castle.king[1] }))) : l;
    }

    squareAt(x, y) {
      const r = this.el.getBoundingClientRect();
      if (x < r.left || x >= r.right || y < r.top || y >= r.bottom) return null;
      let c = Math.floor((x - r.left) / r.width * 8), row = Math.floor((y - r.top) / r.height * 8);
      if (this.orientation === 'black') { c = 7 - c; row = 7 - row; }
      return FILES[c] + (8 - row);
    }

    kingInCheck() {
      if (!this.chess || !this.chess.inCheck()) return null;
      const turn = this.chess.turn(), b = this.chess.board();
      for (const rank of b) for (const p of rank) if (p && p.type === 'k' && p.color === turn) return p.square;
      return null;
    }

    render() {
      if (!this.chess) return;
      const b = this.chess.board();
      const targets = this.sel ? this.targets(this.sel) : [];
      const pre = this.pre && this.premovable(this.pre.color) ? this.pre : null;
      const ahead = this.sel && this.opts.canPremove && targets.length && this.premovable(targets[0].color) ? ' ahead' : '';   // choosing a premove
      const check = this.kingInCheck();
      const flip = this.orientation === 'black';
      let html = '';
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        const row = flip ? 7 - i : i, col = flip ? 7 - j : j;
        const sq = FILES[col] + (8 - row), p = b[row][col];
        const t = targets.find(m => m.to === sq);
        let cls = 'cb-sq ' + ((row + col) % 2 ? 'd' : 'l');
        if (this.last && (this.last.from === sq || this.last.to === sq)) cls += ' lm';
        if (this.sel === sq) cls += ' sel' + ahead;
        if (pre && (pre.from === sq || pre.to === sq)) cls += ' pre';
        if (this.cursor === sq) cls += ' at';
        if (check === sq) cls += ' chk';
        if (t) cls += (p ? ' cap' : ' mv') + ahead;
        let coords = '';
        if (i === 7) coords += `<span class="cb-file">${FILES[col]}</span>`;
        if (j === 0) coords += `<span class="cb-rank">${8 - row}</span>`;
        const img = p ? pieceImg(p.color + p.type.toUpperCase(), 'cb-pc', this.opts.pieces) : '';
        html += `<div class="${cls}" data-sq="${sq}">${img}${coords}</div>`;
      }
      this.el.innerHTML = html;
      this.drawShapes();
      if (this.end) this.drawEnd();
      if (this.drag && this.drag.ghost) { const img = this.el.querySelector(`[data-sq="${this.drag.from}"] .cb-pc`); if (img) img.style.opacity = '.3'; }
      if (this.anim) this.slide(this.anim);
    }

    // ---------- The end of a game: a fallen king on the loser, a crown on the winner ----------
    // winner: 'w' or 'b' after checkmate or time; null takes the two icons away. They appear once, one after the other (pages.css)
    setEnd(winner) {
      if ((winner || null) === (this.end || null)) return;
      this.end = winner || null; this.endAt = performance.now();
      const e = this.el.querySelector('.cb-end'); if (e) e.remove();
      if (this.end) this.drawEnd(); else this.el.querySelectorAll('.cb-sq.mated').forEach(q => q.classList.replace('mated', 'chk'));   // no new drawing: a piece may be gliding
    }
    drawEnd() {
      this.el.querySelectorAll('.cb-sq.chk').forEach(q => q.classList.replace('chk', 'mated'));   // its red fades away
      const mark = (p, body, d) => {
        const [x, y] = this.xy(p.square).map(n => n * 12.5), bx = Math.min(x + 5.55, 97.25), by = Math.max(y - 5.75, 2.75);   // the king's corner, whole at the board's edge
        return `<svg viewBox="0 0 20 20" style="left:${bx}cqw;top:${by}cqw;--fx:${x - bx}cqw;--fy:${y + .6 - by}cqw;--d:${d}s">${body}</svg>`;
      };
      const kings = this.chess.board().flat().filter(p => p && p.type === 'k');
      const box = document.createElement('div'); box.className = 'cb-end'; box.setAttribute('aria-hidden', 'true');   // the page says the result in words
      box.innerHTML = kings.map(p => p.color === this.end ? mark(p, CROWN, 1.25) : mark(p, FALLEN, .6)).join('');
      // The board is drawn again now and then: carry on where the icons were, don't start over
      this.el.style.setProperty('--endt', ((performance.now() - this.endAt) / 1000).toFixed(2) + 's');
      this.el.appendChild(box);
    }

    // Glide a piece from one square to another (set board.anim = { from, to } just before set()).
    // A castling move also glides the rook.
    slide(a) {
      this.anim = null;
      const here = this.dropped === a.from + a.to; this.dropped = '';
      if (here) return;               // you put the piece there yourself: it is already in place
      if (window.fastMoves) return;   // running through the moves (auth.js)
      if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const cell = sq => { let f = FILES.indexOf(sq[0]), r = 8 - +sq[1]; return this.orientation === 'black' ? [7 - f, 7 - r] : [f, r]; };
      const glide = (from, to) => {
        const img = this.el.querySelector(`[data-sq="${to}"] .cb-pc`);
        if (!img || from === to) return;
        const [fx, fy] = cell(from), [tx, ty] = cell(to);
        img.style.transition = 'none';
        img.style.transform = `translate(${(fx - tx) * 100}%, ${(fy - ty) * 100}%)`;
        img.style.zIndex = 4;
        img.getBoundingClientRect();   // start from the old square
        img.style.transition = `transform ${a.ms || 260}ms cubic-bezier(.25,.8,.35,1)`;
        img.style.transform = '';
        img.addEventListener('transitionend', () => { img.style.zIndex = ''; img.style.transition = ''; }, { once: true });
      };
      if (a.castle) { for (const [x, y] of [a.castle.king, a.castle.rook]) a.back ? glide(y, x) : glide(x, y); return; }   // Chess960
      glide(a.from, a.to);
      // Castling: the king moves two files, so move the rook too
      const p = this.chess && this.chess.get(a.to) || this.chess && this.chess.get(a.from);
      if (p && p.type === 'k' && a.from[1] === a.to[1] && Math.abs(FILES.indexOf(a.from[0]) - FILES.indexOf(a.to[0])) === 2) {
        const rank = a.to[1], kingside = a.from[0] === 'g' || a.to[0] === 'g';
        const home = (kingside ? 'h' : 'a') + rank, castled = (kingside ? 'f' : 'd') + rank;
        // Forward: king leaves e-file, rook goes home -> castled square. Backward: the reverse.
        if (a.from[0] === 'e') glide(home, castled); else glide(castled, home);
      }
    }

    // ---------- Right-click drawing ----------
    // Right-click and drag: arrow (L-shaped for a knight's jump). Right-click a square: the whole square turns red.
    // Hold Shift for green, Ctrl for red (a square: orange), Alt for blue. A left click clears them.
    squareColor(e) { return e.shiftKey ? 'rgba(63,174,90,.85)' : e.ctrlKey || e.metaKey ? 'rgba(240,160,48,.9)' : e.altKey ? 'rgba(58,143,224,.85)' : 'rgba(234,112,89,.94)'; }
    shapeColor(e) { return e.shiftKey ? '#3fae5a' : e.ctrlKey || e.metaKey ? '#e0453a' : e.altKey ? '#3a8fe0' : '#f0a030'; }
    xy(sq) {
      let f = FILES.indexOf(sq[0]), r = 8 - +sq[1];
      if (this.orientation === 'black') { f = 7 - f; r = 7 - r; }
      return [f + .5, r + .5];
    }
    shapeSVG(s, preview) {
      const op = preview ? .55 : .8;
      if (s.from === s.to) {   // a circle: a hint to look at this piece. Squares the member highlights are painted instead (drawShapes)
        if (s.paint) return '';
        const [x, y] = this.xy(s.from);
        return `<circle cx="${x}" cy="${y}" r=".45" fill="none" stroke="${s.color}" stroke-width=".07" opacity="${op}"/>`;
      }
      const [x1, y1] = this.xy(s.from), [x2, y2] = this.xy(s.to);
      const dx = x2 - x1, dy = y2 - y1;
      // Knight's jump: go along the long side first, then turn
      const knight = (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1);
      const pts = [[x1, y1]];
      if (knight) pts.push(Math.abs(dx) > Math.abs(dy) ? [x2, y1] : [x1, y2]);
      const [px, py] = pts[pts.length - 1];
      const len = Math.hypot(x2 - px, y2 - py), ux = (x2 - px) / len, uy = (y2 - py) / len;
      const head = .42, hw = .26, bx = x2 - ux * head, by = y2 - uy * head;
      pts.push([bx, by]);
      // Start just outside the piece (near the edge of its square) so the arrow doesn't cover it;
      // on a very short arrow keep a little body before the head
      const [sx, sy] = pts[1], sl = Math.hypot(sx - x1, sy - y1) || 1, off = Math.max(.18, Math.min(.4, sl - .15));
      pts[0] = [x1 + (sx - x1) / sl * off, y1 + (sy - y1) / sl * off];
      const arrow = `<g opacity="${op}"><polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${s.color}" stroke-width=".22" stroke-linejoin="miter"/>
        <polygon points="${x2},${y2} ${bx - uy * hw},${by + ux * hw} ${bx + uy * hw},${by - ux * hw}" fill="${s.color}"/></g>`;
      const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      // A hint arrow eases in: it fades up while sliding a little way into place along its first leg
      if (s.move && !s._in) {
        const [fx, fy] = pts[1], fl = Math.hypot(fx - pts[0][0], fy - pts[0][1]) || 1;
        const ix = ((fx - pts[0][0]) / fl * .3).toFixed(3), iy = ((fy - pts[0][1]) / fl * .3).toFixed(3);
        return `<g class="cb-arrow-in" style="--ix:${-ix}px;--iy:${-iy}px">${this.shapeSVG({ ...s, _in: true }, preview)}</g>`;
      }
      // A knight's hint arrow: the long arm stays put and only the short arm (with the head) glides
      if (s.move && knight && !still) {
        const [cx, cy] = pts[1], d = .25, ex = (bx + ux * d).toFixed(3), ey = (by + uy * d).toFixed(3);
        const anim = 'dur="1.1s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".42 0 .58 1;.42 0 .58 1"';
        return `<g opacity="${op}"><polyline points="${pts[0].join(',')} ${cx},${cy}" fill="none" stroke="${s.color}" stroke-width=".22" stroke-linecap="square"/>
          <line x1="${cx}" y1="${cy}" x2="${bx}" y2="${by}" stroke="${s.color}" stroke-width=".22">
            <animate attributeName="x2" values="${bx};${ex};${bx}" ${anim}/><animate attributeName="y2" values="${by};${ey};${by}" ${anim}/></line>
          <polygon points="${x2},${y2} ${bx - uy * hw},${by + ux * hw} ${bx + uy * hw},${by - ux * hw}" fill="${s.color}">
            <animateTransform attributeName="transform" type="translate" values="0 0;${(ux * d).toFixed(3)} ${(uy * d).toFixed(3)};0 0" ${anim}/></polygon></g>`;
      }
      // Any other hint arrow (s.move) glides back and forth the way it points, a quarter of a square
      return s.move ?`<g class="cb-arrow-move" style="--mx:${(ux * .25).toFixed(3)}px;--my:${(uy * .25).toFixed(3)}px">${arrow}</g>` : arrow;
    }
    drawShapes() {
      let svg = this.el.querySelector('.cb-draw');
      if (!svg) {
        svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'cb-draw'); svg.setAttribute('viewBox', '0 0 8 8'); svg.setAttribute('aria-hidden', 'true');
        this.el.appendChild(svg);
      }
      const d = this.draw;
      // Highlighted squares: the colour lies on the square itself, under the piece
      this.el.querySelectorAll('.cb-sq.hl').forEach(q => { q.classList.remove('hl'); q.style.backgroundImage = ''; q.querySelectorAll('span').forEach(x => { x.style.color = ''; }); });
      for (const s of d ? [...this.shapes, d] : this.shapes) {
        const q = s.paint && s.from === s.to && this.el.querySelector(`[data-sq="${s.from}"]`); if (!q) continue;
        q.classList.add('hl'); q.style.backgroundImage = `linear-gradient(${s.paint},${s.paint}),var(--sq-img,none)`; q.querySelectorAll('span').forEach(x => { x.style.color = '#17191a'; });
      }
      svg.innerHTML = this.shapes.map(s => this.shapeSVG(s)).join('') + (d && d.to ? this.shapeSVG(d, true) : '');
    }

    down(e) {
      if (e.button === 2) {   // start drawing
        const sq = this.squareAt(e.clientX, e.clientY);
        if (this.pre) { e.preventDefault(); return this.clearPremove('cancelled'); }
        if (sq) { e.preventDefault(); this.draw = { from: sq, to: sq, color: this.shapeColor(e), paint: this.squareColor(e) }; this.drawShapes(); }
        return;
      }
      if (e.button === 0 && this.shapes.length) this.clearShapes();
      if (e.button !== 0 || !this.chess || this.el.querySelector('.cb-promo')) return;
      const sq = this.squareAt(e.clientX, e.clientY);
      if (!sq) return;
      e.preventDefault();
      if (this.drag) return;                   // a second finger
      this.dropped = '';
      this.clearPremove('cancelled');          // pressing the board takes a premove back; the same press can start another one
      if (this.sel && this.targets(this.sel).some(m => m.to === sq)) return this.tryMove(this.sel, sq);
      const p = this.chess.get(sq);
      if (p && this.usable(p.color) && this.targets(sq).length) {
        this.sel = sq; this.render();
        this.drag = { from: sq, x: e.clientX, y: e.clientY, ghost: null, color: p.color };
      } else if (this.sel) { this.sel = null; this.render(); }
    }

    move(e) {
      if (this.draw) {
        const sq = this.squareAt(e.clientX, e.clientY);
        if (sq && sq !== this.draw.to) { this.draw.to = sq; this.drawShapes(); }
        return;
      }
      const d = this.drag;
      if (!d) return;
      if (!d.ghost) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
        const img = this.el.querySelector(`[data-sq="${d.from}"] .cb-pc`);
        if (!img) return;
        const size = this.el.getBoundingClientRect().width / 8;
        d.ghost = img.cloneNode();
        d.ghost.className = 'cb-ghost';
        d.ghost.style.cssText = `left:0;top:0;width:${size}px;height:${size}px;will-change:transform`;
        document.body.appendChild(d.ghost);
        img.style.opacity = '.3';
        d.size = size;
      }
      d.ghost.style.transform = `translate(${e.clientX - d.size / 2}px,${e.clientY - d.size / 2}px)`;
    }

    up(e) {
      if (this.draw && e.button === 2) {
        const s = this.draw; this.draw = null;
        // Drawing the same shape again removes it
        const i = this.shapes.findIndex(x => x.from === s.from && x.to === s.to);
        if (i >= 0) { const same = this.shapes[i].color === s.color; this.shapes.splice(i, 1); if (!same) this.shapes.push(s); }
        else this.shapes.push(s);
        this.drawShapes();
        return;
      }
      const d = this.drag;
      if (!d) return;
      this.drag = null;
      if (!d.ghost) return;
      d.ghost.remove();
      const sq = this.squareAt(e.clientX, e.clientY);
      const p = this.chess.get(d.from);        // it may have been taken while you were holding it
      if (sq && sq !== d.from && p && p.color === d.color && this.targets(d.from).some(m => m.to === sq)) { this.dropped = d.from + sq; this.tryMove(d.from, sq); }
      else { if (sq && sq !== d.from && p && p.color === d.color && window.playSound) playSound('illegal'); this.render(); }   // sound.js
    }

    tryMove(from, to) {
      const moves = this.targets(from).filter(m => m.to === to);
      if (!moves.length) return;
      this.sel = null;
      if (moves.some(m => m.promotion)) {
        if (getBoardPrefs().autoQueen) return this.give({ from, to, promotion: 'q' }, moves[0].color);
        return this.askPromotion(from, to, moves[0].color);
      }
      this.give({ from, to }, moves[0].color);
    }
    // The move goes to the page, or waits as a premove. A promotion may be chosen after the opponent has moved: what counts is now
    give(m, color) {
      if (!this.opts.canPremove) return this.opts.onMove(m);
      const fits = l => l.some(x => x.to === m.to);
      if (this.opts.canMove(color)) { if (fits(this.legal(m.from))) return this.opts.onMove(m); }
      else if (this.premovable(color) && fits(this.preTargets(m.from))) return this.setPremove(m, color);
      this.render();
    }

    askPromotion(from, to, color) {
      this.render();
      // A column of pieces that grows from the promotion square towards the middle of the board, with × to cancel
      let c = FILES.indexOf(to[0]), row = 8 - +to[1];
      if (this.orientation === 'black') { c = 7 - c; row = 7 - row; }
      const box = document.createElement('div');
      box.className = 'cb-promo';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', 'Promote to'); box.dataset.color = color;
      box.innerHTML = `<div class="cb-promo-col ${row === 0 ? 'down' : 'up'}" style="left:${c * 12.5}%">` + ['q', 'n', 'r', 'b'].map(t =>
        `<button type="button" data-p="${t}" title="${{ q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[t]}" aria-label="${{ q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[t]}">${pieceImg(color + t.toUpperCase(), '', this.opts.pieces)}</button>`).join('') +
        '<button type="button" class="cb-promo-x" aria-label="Cancel">×</button></div>';
      setTimeout(() => { const q = box.querySelector('button'); if (q) q.focus({ preventScroll: true }); }, 0);
      box.addEventListener('keydown', e => { if (e.key === 'Escape') { box.remove(); this.render(); } });
      box.addEventListener('pointerdown', e => e.stopPropagation());
      box.addEventListener('click', e => {
        const b = e.target.closest('button[data-p]');
        box.remove();
        if (b) this.give({ from, to, promotion: b.dataset.p }, color);
        else this.render();
      });
      this.el.appendChild(box);
    }

    // ---------- The keyboard: Tab to the board, arrows between squares, Enter picks up and puts down ----------
    // Only once the board has the keyboard's focus; everywhere else the arrow keys step through the moves
    useKeys() {
      const el = this.el, say = document.createElement('div'); say.className = 'cv-hide'; say.setAttribute('aria-live', 'polite'); el.after(say);
      el.tabIndex = 0; el.setAttribute('role', 'application');
      el.setAttribute('aria-label', 'Chessboard. Arrow keys go from square to square, Enter picks up a piece and puts it down, Escape lets go');
      const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
      el.addEventListener('blur', () => { if (this.cursor) { this.cursor = null; this.render(); } });
      el.addEventListener('keydown', e => {
        if (e.target !== el || !this.chess || !el.matches(':focus-visible') || e.ctrlKey || e.metaKey || e.altKey) return;
        const d = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key], black = this.orientation === 'black';
        if (d) {
          let f = this.cursor ? FILES.indexOf(this.cursor[0]) : black ? 3 : 4, r = this.cursor ? +this.cursor[1] : black ? 7 : 2;
          if (this.cursor) { f = Math.max(0, Math.min(7, f + d[0] * (black ? -1 : 1))); r = Math.max(1, Math.min(8, r + d[1] * (black ? -1 : 1))); }
          this.cursor = FILES[f] + r;
        } else if ((e.key === 'Enter' || e.key === ' ') && this.cursor) {
          const sq = this.cursor, p = this.chess.get(sq);
          if (this.sel && this.targets(this.sel).some(m => m.to === sq)) { this.tryMove(this.sel, sq); say.textContent = this.pre ? 'Premove set' : 'Played'; e.preventDefault(); e.stopPropagation(); return; }
          this.clearPremove('cancelled');
          this.sel = p && this.sel !== sq && this.usable(p.color) && this.targets(sq).length ? sq : null;
        } else if (e.key === 'Escape' && this.sel) this.sel = null;
        else return;
        e.preventDefault(); e.stopPropagation(); this.render();
        const p = this.chess.get(this.cursor || 'a1');
        say.textContent = this.sel && this.sel === this.cursor ? `${this.cursor}, picked up. Can go to ${this.targets(this.sel).map(m => m.to).join(', ')}` : `${this.cursor}, ${p ? (p.color === 'w' ? 'white ' : 'black ') + NAMES[p.type] : 'empty'}`;
      });
    }
  }

  // The squares to light up for a move, and how the piece glides there (or back). Chess960 castling is written as king onto rook
  const moveSquares = m => m.castle ? { from: m.castle.king[0], to: m.castle.king[1] } : { from: m.from, to: m.to };
  const moveGlide = (m, back) => { const s = moveSquares(m); return { ...(back ? { from: s.to, to: s.from } : s), ...(m.castle ? { castle: m.castle, back: !!back } : {}) }; };

  // Captured pieces: fills every [data-caps="white"] / [data-caps="black"] element on the page
  // with the pieces that side has taken, plus its material lead (e.g. +2).
  const VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const START = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  function updateCaptures(chess) {
    if (!chess) return;
    const count = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
    for (const rank of chess.board()) for (const p of rank) if (p && p.type !== 'k') count[p.color][p.type]++;
    const material = c => Object.keys(VALUES).reduce((t, k) => t + VALUES[k] * count[c][k], 0);
    const lead = material('w') - material('b');
    for (const side of ['white', 'black']) {
      const me = side[0], them = me === 'w' ? 'b' : 'w';
      let html = '';
      for (const t of ['p', 'n', 'b', 'r', 'q']) {
        // Pieces of theirs that are gone (a promoted pawn can make this negative: show none)
        const gone = Math.max(0, START[t] - count[them][t]);
        if (gone) html += `<span class="cap-grp" data-n="${gone}">${pieceImg(them + t.toUpperCase(), 'cap-pc cap-' + them).repeat(gone)}</span>`;
      }
      const mine = me === 'w' ? lead : -lead;
      if (mine > 0) html += `<span class="cap-lead">+${mine}</span>`;
      document.querySelectorAll(`[data-caps="${side}"]`).forEach(el => { el.innerHTML = html; });
    }
  }

  // Shared helpers for the game pages
  function formatClock(ms) {
    ms = Math.max(0, ms);
    if (ms < 10000) return (ms / 1000).toFixed(1);
    const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
  }
  // ---------- Moves as text: the same outline symbols for both sides ----------
  // Only what is shown changes: the move itself stays plain SAN everywhere else, and its letter stays in the text (for copying and
  // for screen readers). A move is read by its structure, so castling and anything that isn't a move is left as it is.
  const FIGURES = {
    K: ['M13.5 2V10M9.5 6H17.5 M13.5 13C4 6 0 18 7 24L5 30H22L20 24C27 18 23 6 13.5 13Z', 'M7 24Q13.5 21 20 24'],
    Q: ['M3 8L9 16L13.5 4L18 16L24 8L21 24H6Z M7 26H20L23 30H4Z', ''],
    R: ['M4 4H9V10H11V4H16V10H18V4H23V12L19 16V25L22 30H5L8 25V16L4 12Z', 'M8 16H19M8 25H19'],
    B: ['M13.5 2C11 7 4 13 5 19Q6 23 10 24H17Q21 23 22 19C23 13 16 7 13.5 2Z M8 26H19L22 30H5Z', 'M17 9L12 15'],
    N: ['M8 9L12 3L16 8Q24 11 23 22V30H6Q5 25 11 21L15 17L5 21L1 17Z', 'M11 10L12 10.8M16 15Q16 19 11 22']
  };
  const sanEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const figure = p => `<svg class="fn-i" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><g transform="translate(2.5 0)" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="1.7" d="${FIGURES[p][0]}"/>${FIGURES[p][1] ? `<path stroke-width="1.5" d="${FIGURES[p][1]}"/>` : ''}</g></svg><bdi class="fn-l">${p}</bdi>`;
  const PIECE_MOVE = /^([KQRBN])([a-h]?[1-8]?x?[a-h][1-8][+#]?[!?]{0,2})$/, PROMOTION = /^((?:[a-h]x)?[a-h][18]=)([QRBN])([+#]?[!?]{0,2})$/;
  function moveFig(san) {
    let m = PIECE_MOVE.exec(san); if (m) return `<bdi class="fn">${figure(m[1])}${m[2]}</bdi>`;
    m = PROMOTION.exec(san); return m ? `<bdi class="fn">${m[1]}${figure(m[2])}${m[3]}</bdi>` : sanEsc(san);
  }
  // The same, or plain letters for members who chose those
  const moveNote = san => { let l = false; try { l = localStorage.getItem('notation') === 'letter'; } catch {} return l ? sanEsc(san) : moveFig(san); };
  // A line of moves in text, like "1.d4 d5 2.Bf4"
  const moveLine = (text, draw = moveFig) => String(text).split(' ').map(t => { const m = /^(\d+\.+)?(.*)$/.exec(t); return (m[1] || '') + draw(m[2]); }).join(' ');
  function moveListHTML(history) {
    let html = '';
    for (let i = 0; i < history.length; i += 2) {
      html += `<li><span class="mn">${i / 2 + 1}.</span><span class="mw">${history[i]}</span><span class="mb">${history[i + 1] || ''}</span></li>`;
    }
    return html;
  }
  // Why a game ended, from chess.js's point of view (null if it continues)
  function gameOverReason(chess) {
    if (chess.isCheckmate()) return 'checkmate';
    if (chess.isStalemate()) return 'stalemate';
    if (chess.isInsufficientMaterial()) return 'insufficient';
    if (chess.isThreefoldRepetition()) return 'threefold';
    if (chess.isDraw()) return 'fifty';
    return null;
  }
  const REASON_TEXT = {
    checkmate: 'by checkmate', stalemate: 'by stalemate', insufficient: 'by insufficient material',
    threefold: 'by threefold repetition', fifty: 'by the 50-move rule', timeout: 'on time', timevsinsufficient: 'on time: the other side has too few pieces to win',
    resignation: 'by resignation', agreement: 'by agreement'
  };

  // Icons for the game toolbar (simple line drawings, our own)
  const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const GAME_ICONS = {
    resign: ic('<path d="M5 21V4M5 4h12l-2.5 4.5L17 13H5"/>'),
    draw: ic('<text x="12" y="17.5" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor" stroke="none">&#189;</text>'),
    undo: ic('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
    flip: ic('<path d="M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4"/>'),
    soundOn: ic('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
    soundOff: ic('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>'),
    sounds: ic('<path d="M9 18V5.5l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'),
    abort: ic('<path d="M6 6l12 12M18 6 6 18"/>'),
    berserk: ic('<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/>'),
    check: ic('<path d="m5 12.5 4.5 4.5L19 7.5"/>')
  };
  // The evaluation bar follows its value like a weight on a soft spring: a new reading changes where it is going, never how fast it is
  // moving, so many readings in a row still look like one movement. The styles turn --e into a transform (design.css).
  const bars = new WeakMap(), calm = matchMedia('(prefers-reduced-motion: reduce)');
  function slideBar(el, pct) {
    let b = bars.get(el); if (!b) bars.set(el, b = { x: 50, v: 0, to: 50, run: 0, t: 0 });
    b.to = Math.max(0, Math.min(100, pct));
    const put = () => el.style.setProperty('--e', +b.x.toFixed(3) + '%');
    if (calm.matches || document.hidden || !el.offsetParent) { cancelAnimationFrame(b.run); b.run = 0; b.x = b.to; b.v = 0; return put(); }
    if (b.run || b.x === b.to) return;
    const W = 11; b.t = 0;
    const step = now => {
      const dt = b.t ? Math.min(.05, (now - b.t) / 1000) : 1 / 60; b.t = now;
      const d = b.x - b.to, k = Math.exp(-W * dt), c = b.v + W * d; b.x = b.to + (d + c * dt) * k; b.v = (b.v - W * c * dt) * k;
      if (Math.abs(b.x - b.to) < .02 && Math.abs(b.v) < .2) { b.x = b.to; b.v = 0; b.run = 0; } else b.run = requestAnimationFrame(step);
      put();
    };
    b.run = requestAnimationFrame(step);
  }
  Object.assign(window, { slideBar, moveSquares, moveGlide, GAME_ICONS, Board, PIECES, formatClock, moveFig, moveNote, moveLine, moveListHTML, gameOverReason, REASON_TEXT,
    updateCaptures, BOARD_THEMES, PIECE_SETS, PREMOVE_COLORS, getBoardPrefs, setBoardPrefs, applyBoardPrefs, pieceSrc, pieceImg, themeVars, squareCSS, END_ICONS: { crown: CROWN, fallen: FALLEN } });
})();
