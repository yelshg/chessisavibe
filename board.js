// Chess Is A Vibe: a playable chess board (click or drag to move), shared by the game pages.
// Move rules come from chess.js; this file only draws the board and handles the mouse/touch.
// Chess pieces: "cburnett" set by Colin M.L. Burnett (https://en.wikipedia.org/wiki/User:Cburnett),
// licensed GPLv2+ (https://www.gnu.org/licenses/gpl-2.0.txt), via Lichess (github.com/lichess-org/lila).
// "Boxwood" is the club's own set (pieces/boxwood/). Other piece sets (chosen in Settings) load from Lichess's
// repository; authors and licences are in PIECE_SETS below.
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
  const BOARD_THEMES = {
    sand:     { label: 'Sand', l: '#d6d0c4', d: '#8e8574' },
    wood:     { label: 'Light wood', l: '#efd8b4', d: '#b3865f' },
    walnut:   { label: 'Walnut', l: '#d8b48a', d: '#7d5232', grain: true },
    meadow:   { label: 'Meadow', l: '#e8ebd0', d: '#6f8f4e' },
    mint:     { label: 'Mint', l: '#e4f1e8', d: '#7aac8b' },
    glacier:  { label: 'Glacier', l: '#e6eef2', d: '#7d9db5' },
    harbor:   { label: 'Harbor', l: '#dee3e6', d: '#8ca2ad' },
    ocean:    { label: 'Ocean', l: '#d3e5f5', d: '#4f86c6' },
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
  const DEFAULT_PREFS = { board: 'sand', pieces: 'cburnett', coords: true, legal: true, highlight: true, autoQueen: false, confirmResign: true, premove: true, premoveColor: 'blue' };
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
  function themeVars(t) {
    const grain = c => `repeating-linear-gradient(100deg, rgba(0,0,0,.05) 0 2px, transparent 2px 7px), linear-gradient(160deg, rgba(255,255,255,.08), rgba(0,0,0,.08))`;
    return { '--sq-l': t.l, '--sq-d': t.d, '--sq-img': t.grain ? grain() : 'none' };
  }
  const ALL_BOARDS = new Set();
  function applyBoardPrefs(p) {
    p = p || getBoardPrefs();
    const root = document.documentElement, vars = themeVars(BOARD_THEMES[p.board]);
    for (const k in vars) root.style.setProperty(k, vars[k]);
    root.style.setProperty('--pre', PREMOVE_COLORS[p.premoveColor].c);
    root.classList.toggle('cb-no-coords', !p.coords);
    root.classList.toggle('cb-no-legal', !p.legal);
    root.classList.toggle('cb-no-highlight', !p.highlight);
    ALL_BOARDS.forEach(b => { if (!p.premove) b.clearPremove('off'); if (b.el.isConnected) b.render(); else ALL_BOARDS.delete(b); });
  }
  function setBoardPrefs(p) { localStorage.setItem('boardPrefs', JSON.stringify({ ...getBoardPrefs(), ...p })); applyBoardPrefs(); }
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
    let from = null;
    // At (or past) the biggest size, forget the number so the board keeps filling the window
    const resize = (px, max) => { px = Math.max(MIN, Math.round(px)); let s = px >= max - 4 ? 0 : px; applySize(s);
      // Next to an evaluation bar the board gets a little less than the size set: make up the difference
      if (s) { const short = Math.round(px - width()); if (short > 0) applySize(s += short); }
      return s; };
    btn.addEventListener('pointerdown', e => {
      if (e.button) return;
      e.preventDefault(); btn.setPointerCapture(e.pointerId);
      from = { x: e.clientX, y: e.clientY, w: width(), max: fit(), size: savedSize() };
      root.classList.add('cb-resizing');
    });
    btn.addEventListener('pointermove', e => {
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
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
  class Board {
    // opts: { orientation, canMove(color) -> bool, legal(square) -> verbose moves, onMove({from,to,promotion}), pieces (set, for previews) }
    // Game pages also give: canPremove(color) -> bool (the opponent is thinking), onPremove(premove or null, why), keys (play with the keyboard)
    constructor(el, opts) {
      this.el = el; this.opts = opts;
      this.orientation = opts.orientation || 'white';
      this.sel = null; this.last = null; this.drag = null; this.chess = null;
      this.shapes = []; this.draw = null;   // right-click arrows and circles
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
      // While you are choosing a premove the opponent may move: the piece you hold and an open promotion choice stay as they are
      const was = this.opts.canPremove && this.sel, p = was && chess.get(was), box = this.opts.canPremove && this.el.querySelector('.cb-promo');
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
    legal(sq) { return this.opts.legal ? this.opts.legal(sq) : []; }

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
      if (this.drag && this.drag.ghost) { const img = this.el.querySelector(`[data-sq="${this.drag.from}"] .cb-pc`); if (img) img.style.opacity = '.3'; }
      if (this.anim) this.slide(this.anim);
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
    // Right-click and drag: arrow (L-shaped for a knight's jump). Right-click a square: circle.
    // Hold Shift for green, Ctrl for red, Alt for blue. A left click clears them.
    shapeColor(e) { return e.shiftKey ? '#3fae5a' : e.ctrlKey || e.metaKey ? '#e0453a' : e.altKey ? '#3a8fe0' : '#f0a030'; }
    xy(sq) {
      let f = FILES.indexOf(sq[0]), r = 8 - +sq[1];
      if (this.orientation === 'black') { f = 7 - f; r = 7 - r; }
      return [f + .5, r + .5];
    }
    shapeSVG(s, preview) {
      const op = preview ? .55 : .8;
      if (s.from === s.to) {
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
      svg.innerHTML = this.shapes.map(s => this.shapeSVG(s)).join('') + (d && d.to ? this.shapeSVG(d, true) : '');
    }

    down(e) {
      if (e.button === 2) {   // start drawing
        const sq = this.squareAt(e.clientX, e.clientY);
        if (this.pre) { e.preventDefault(); return this.clearPremove('cancelled'); }
        if (sq) { e.preventDefault(); this.draw = { from: sq, to: sq, color: this.shapeColor(e) }; this.drawShapes(); }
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
      else this.render();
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

  // ---------- Sounds ----------
  // Events: move, capture, castle, check, end (game over), lowtime.
  // "file" sets are free Lichess sets (see sounds/README.txt); "synth" sets are made
  // here with the Web Audio API, so they need no files.
  const SOUND_EVENTS = ['move', 'capture', 'castle', 'check', 'end', 'lowtime'];
  const LICHESS = 'https://cdn.jsdelivr.net/gh/lichess-org/lila@master/public/sound/';
  const LFILE = { move: 'Move', capture: 'Capture', castle: 'Move', check: 'Check', end: 'GenericNotify', lowtime: 'LowTime' };
  const SOUND_SETS = {
    sfx:        { label: 'SFX', by: 'Enigmahack, Lichess', license: 'AGPLv3+', kind: 'file', local: true },
    classic:    { label: 'Classic wood (default)', by: 'Chess Is A Vibe', license: 'own', kind: 'synth' },
    tournament: { label: 'Tournament (heavy)', by: 'Chess Is A Vibe', license: 'own', kind: 'synth' },
    club:       { label: 'Club (bright)', by: 'Chess Is A Vibe', license: 'own', kind: 'synth' },
    felt:       { label: 'Felt pieces', by: 'Chess Is A Vibe', license: 'own', kind: 'synth' },
    nes:        { label: 'NES', by: 'Enigmahack, Lichess', license: 'AGPLv3+', kind: 'file' },
    piano:      { label: 'Piano', by: 'Enigmahack, Lichess', license: 'AGPLv3+', kind: 'file' },
    futuristic: { label: 'Futuristic', by: 'Enigmahack, Lichess', license: 'AGPLv3+', kind: 'file' },
    none:       { label: 'Silent', by: '', license: '', kind: 'none' }
  };
  const DEFAULT_PICK = { move: 'classic', capture: 'classic', castle: 'classic', check: 'classic', end: 'classic', lowtime: 'classic' };

  const audioCache = {};
  function fileURL(set, ev) {
    const S = SOUND_SETS[set];
    if (S.local) return 'sounds/' + (ev === 'castle' ? 'move' : ev) + '.mp3';
    return LICHESS + set + '/' + (ev === 'castle' && S.castle ? S.castle : LFILE[ev]) + '.mp3';
  }
  // If the CDN refuses a file, load it straight from GitHub instead
  function loadAudio(url) {
    const a = new Audio(url); a.preload = 'auto';
    if (url.startsWith(LICHESS)) a.onerror = () => { a.onerror = null; a.src = url.replace(LICHESS, 'https://raw.githubusercontent.com/lichess-org/lila/master/public/sound/'); a.load(); };
    return a;
  }
  function playFile(url) {
    let a = audioCache[url];
    if (!a) a = audioCache[url] = loadAudio(url);
    try { a.currentTime = 0; const p = a.play(); if (p && p.catch) p.catch(() => {}); } catch {}
  }

  // Tiny synthesizer: tones and filtered noise bursts
  let actx = null;
  const ac = () => {
    if (!actx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; actx = new C(); }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  };
  function tone(c, at, o) {
    const osc = c.createOscillator(), g = c.createGain(), t = c.currentTime + at, d = o.dur || .08;
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || .3, t + (o.attack || .003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g).connect(o.out || c.destination); osc.start(t); osc.stop(t + d + .02);
  }
  let noiseBuf = null;
  function noise(c, at, o) {
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * .4, c.sampleRate);
      const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource(), flt = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at, d = o.dur || .05;
    src.buffer = noiseBuf; flt.type = o.filter || 'bandpass'; flt.frequency.value = o.fq || 1200; flt.Q.value = o.Q || 1;
    g.gain.setValueAtTime(o.vol || .4, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(flt).connect(g).connect(o.out || c.destination); src.start(t); src.stop(t + d + .02);
  }
  const chime = (c, notes, o = {}) => notes.forEach((f, i) => tone(c, i * (o.gap || .12), { f, type: o.type || 'sine', dur: o.dur || .35, vol: o.vol || .22 }));
  // Realistic piece-on-board sounds: a short "tap", a few wood resonances and a low
  // thump from the board, through a little room echo. Made here, not copied from anywhere.
  let room = null;
  function roomOut(c) {
    if (room) return room;
    const input = c.createGain(), dry = c.createGain(), wet = c.createGain(), conv = c.createConvolver(), comp = c.createDynamicsCompressor();
    const len = Math.floor(c.sampleRate * .35), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.5); }
    conv.buffer = ir; wet.gain.value = .18;
    input.connect(dry).connect(comp); input.connect(conv).connect(wet).connect(comp); comp.connect(c.destination);
    return room = input;
  }
  function knock(c, at, o) {
    const out = roomOut(c), p = o.pitch || 1, v = o.vol || 1, dec = o.decay || 1;
    noise(c, at, { fq: 2600 * (o.bright || 1), Q: .8, dur: .012, vol: .55 * v, out });
    for (const [f, a, d] of [[720, 1, .07], [1340, .55, .05], [2150, .3, .035], [3300, .15, .02]])
      tone(c, at, { f: f * p, dur: d * dec, vol: .22 * a * v, attack: .001, out });
    tone(c, at, { f: 150 * p, f2: 95 * p, dur: .07 * dec, vol: .35 * v * (o.body ?? 1), attack: .002, out });
  }
  const woodSet = k => {
    const m = (x) => ({ ...k, ...x, vol: (k.vol || 1) * (x.vol || 1), pitch: (k.pitch || 1) * (x.pitch || 1), bright: (k.bright || 1) * (x.bright || 1) });
    return {
      move:    c => knock(c, 0, k),
      capture: c => { knock(c, 0, m({ vol: 1.25, bright: 1.3, pitch: 1.08 })); knock(c, .028, m({ vol: .7, pitch: 1.25, body: .3 })); },
      castle:  c => { knock(c, 0, m({ vol: .85 })); knock(c, .13, m({ pitch: .94 })); },
      check:   c => { knock(c, 0, m({ vol: 1.1 })); knock(c, .085, m({ pitch: 1.35, vol: .8, body: .2 })); },
      end:     c => { const out = roomOut(c); [[659, 0], [880, .13]].forEach(([f, t]) => { tone(c, t, { f, dur: .6, vol: .12, attack: .004, out }); tone(c, t, { f: f * 2, dur: .3, vol: .04, attack: .004, out }); }); },
      lowtime: c => { knock(c, 0, m({ pitch: 1.6, vol: .5, body: 0, decay: .6 })); knock(c, .16, m({ pitch: 1.35, vol: .5, body: 0, decay: .6 })); }
    };
  };
  const SYNTH = {
    classic:    woodSet({}),
    tournament: woodSet({ pitch: .78, body: 1.5, decay: 1.3, bright: .8, vol: 1.1 }),
    club:       woodSet({ pitch: 1.2, body: .6, decay: .8, bright: 1.25 }),
    felt:       woodSet({ pitch: .9, body: .9, decay: .6, bright: .5, vol: .9 })
  };

  function previewSound(set, ev) {
    const S = SOUND_SETS[set]; if (!S) return;
    if (S.kind === 'file') playFile(fileURL(set, ev));
    else if (S.kind === 'synth') { const c = ac(); if (c) SYNTH[set][ev](c); }
  }
  function getSoundPick() {
    let p = {}; try { p = JSON.parse(localStorage.getItem('soundPick') || '{}') || {}; } catch {}
    const out = { ...DEFAULT_PICK };
    for (const ev of SOUND_EVENTS) if (SOUND_SETS[p[ev]]) out[ev] = p[ev];
    return out;
  }
  function setSoundPick(p) { localStorage.setItem('soundPick', JSON.stringify(p)); }
  // Load the chosen file sounds early so the first move isn't late
  try { const p = getSoundPick(); for (const ev of SOUND_EVENTS) if (SOUND_SETS[p[ev]].kind === 'file') { const u = fileURL(p[ev], ev); if (!audioCache[u]) audioCache[u] = loadAudio(u); } } catch {}

  const soundOn = () => localStorage.getItem('sound') !== 'off';
  function playSound(name) {
    if (!soundOn() || !SOUND_EVENTS.includes(name)) return;
    previewSound(getSoundPick()[name], name);
  }
  // The right sound for a chess.js move: check, then castling, then capture, then a quiet move
  function playMoveSound(move) {
    if (!move || window.fastMoves) return;
    if (/[+#]/.test(move.san)) playSound('check');
    else if (/^O-O/.test(move.san) || /[kq]/.test(move.flags || '')) playSound('castle');
    else if (move.captured || /x/.test(move.san)) playSound('capture');
    else playSound('move');
  }
  function setSound(on) { localStorage.setItem('sound', on ? 'on' : 'off'); }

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
  Object.assign(window, { GAME_ICONS, Board, PIECES, formatClock, moveListHTML, gameOverReason, REASON_TEXT, playSound, playMoveSound, soundOn, setSound, SOUND_SETS, SOUND_EVENTS, previewSound, getSoundPick, setSoundPick,
    updateCaptures, BOARD_THEMES, PIECE_SETS, PREMOVE_COLORS, getBoardPrefs, setBoardPrefs, applyBoardPrefs, pieceSrc, pieceImg, themeVars });
})();
