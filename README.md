# Word Checker

## What is it?
- A simple, single-page web application  for checking the validity of words - for use in word games etc..
- Shows you lists of nearby words and words with similar endings.
- Also shows you the definition if available.
- Lets you scroll these lists and double-click any word shown to check it.

![Screenshot of Word Checker app](wcgui.png)

## How do I use it?
- Visit the *Releases* page and find the latest release.
- Download the zip or tar file, unzip it and run a web server on some unprivileged port, e.g.

```bash
03:00: scratch0 ⧝ curl -L https://github.com/teraspora/word_checker/archive/refs/tags/v0.1.1.zip -o wc.zip
  % Total    % Received % Xferd  Average Speed   Time    Time     Time  Current
                                 Dload  Upload   Total   Spent    Left  Speed
  0     0    0     0    0     0      0      0 --:--:-- --:--:-- --:--:--     0
100 1515k    0 1515k    0     0  1497k      0 --:--:--  0:00:01 --:--:-- 6324k

03:01: scratch0 ⧝ unzip wc.zip 
Archive:  wc.zip
8c75d41cd77512df320152fbd76d2056b30ef538
   creating: word_checker-0.1.1/
  inflating: word_checker-0.1.1/AGENTS.md  
  inflating: word_checker-0.1.1/index.html  
  inflating: word_checker-0.1.1/main.css  
  inflating: word_checker-0.1.1/main.js  
  inflating: word_checker-0.1.1/sowpods.txt  
  inflating: word_checker-0.1.1/sowpods_reversed_words_sorted.txt  

03:01: scratch0 ⧝ cd word_checker-0.1.1/

03:01: word_checker-0.1.1 ⧝ ll
total 5.2M
-rw-rw-r-- 1 john john 1.3K 2026-12-02 02:32 AGENTS.md
-rw-rw-r-- 1 john john 2.8K 2026-12-02 02:32 index.html
-rw-rw-r-- 1 john john 3.5K 2026-12-02 02:32 main.css
-rw-rw-r-- 1 john john  13K 2026-12-02 02:32 main.js
-rw-rw-r-- 1 john john 2.6M 2026-12-02 02:32 sowpods.txt
-rw-rw-r-- 1 john john 2.6M 2026-12-02 02:32 sowpods_reversed_words_sorted.txt

03:01: word_checker-0.1.1 ⧝ python -m http.server 3001
Serving HTTP on 0.0.0.0 port 3001 (http://0.0.0.0:3001/) ...
127.0.0.1 - - [02/Dec/2026 03:02:01] "GET / HTTP/1.1" 200 -
127.0.0.1 - - [02/Dec/2026 03:02:01] "GET /main.css HTTP/1.1" 200 -
127.0.0.1 - - [02/Dec/2026 03:02:01] "GET /main.js HTTP/1.1" 200 -
...
```
- In a web browser, visit the URL displayed by the server, in this case http://0.0.0.0:3001/.
- If you want to access it on other devices on your local newtwork, make sure to allow the port in the firewall on the server host:  For example, with `ufw` do something like:
`$ sudo ufw allow from 192.168.1.0/24 to any port 3001 proto tcp`
