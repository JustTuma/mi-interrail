#!/bin/bash
# Diagnóstico de la clave de Gemini: qué modelos tiene y cuáles responden.
# La clave se escribe sin que se vea y no se guarda en ningún sitio.
set -u
printf "Pega tu clave de Gemini y pulsa Enter (no se verá): "
read -rs KEY
echo
[ -z "$KEY" ] && { echo "No has escrito ninguna clave."; exit 1; }

API="https://generativelanguage.googleapis.com/v1beta"
MODELS_JSON=$(curl -s -m 20 -H "x-goog-api-key: $KEY" "$API/models?pageSize=200")
echo "$MODELS_JSON" | python3 -c '
import json, sys
d = json.load(sys.stdin)
if "error" in d:
    print("ERROR al listar modelos:", d["error"].get("status"), "-", d["error"].get("message", "")[:200]); sys.exit(0)
ms = [m["name"].replace("models/", "") for m in d.get("models", []) if "generateContent" in m.get("supportedGenerationMethods", [])]
print("Modelos de texto disponibles:", len(ms))
for m in ms: print("  -", m)
' || exit 1

CANDIDATES=$(echo "$MODELS_JSON" | python3 -c '
import json, sys
d = json.load(sys.stdin)
ms = [m["name"].replace("models/", "") for m in d.get("models", []) if "generateContent" in m.get("supportedGenerationMethods", [])]
ms = [m for m in ms if m.startswith("gemini-") and not any(x in m for x in ("tts","image","audio","live","embedding","vision","thinking","computer","robotics","learnlm","nano"))]
for m in ms: print(m)
' 2>/dev/null)

echo
echo "Probando cada modelo con un «Hola» (una consulta por modelo):"
for M in $CANDIDATES; do
  OUT=$(curl -s -m 60 -w "\n%{http_code}" -H "x-goog-api-key: $KEY" -H "Content-Type: application/json" \
    -d '{"contents":[{"role":"user","parts":[{"text":"Responde solo: ok"}]}]}' "$API/models/$M:generateContent")
  CODE=$(echo "$OUT" | tail -n1)
  BODY=$(echo "$OUT" | sed '$d')
  MSG=$(echo "$BODY" | python3 -c 'import json,sys
try:
  d=json.load(sys.stdin)
  if "error" in d: print(d["error"].get("message","")[:160].replace("\n"," "))
  else: print("respuesta:", d["candidates"][0]["content"]["parts"][0]["text"].strip()[:40])
except Exception as e: print("(sin detalle)")' 2>/dev/null)
  printf "  %-38s %s  %s\n" "$M" "$CODE" "$MSG"
  sleep 1
done
unset KEY
echo
echo "Listo. Copia todo esto (no incluye tu clave) y pégalo en el chat."
