# HeyGen Runbook — Antonio Cook · 30s Cinematic Founder Intro

One-shot runbook to generate a 30-second landscape cinematic founder intro of Antonio Cook for Mogul Maker Academy. Built because the install sandbox couldn't reach `api.heygen.com`; run this on a host that can.

**Prereqs already done in `claude/setup-heygen-skills-gdiXc`:**
- `heygen-skills` cloned to `~/.claude/skills/heygen-skills`
- `HEYGEN_API_KEY` exported in `~/.bashrc`
- `heygen` CLI v0.0.9 installed at `~/.local/bin/heygen`
- `AVATAR-ANTONIO.md` at the workspace root (this repo)

If you're running this from a fresh host instead, install the CLI:
```bash
curl -fsSL https://static.heygen.ai/cli/install.sh | bash
export HEYGEN_API_KEY=sk_V2_...   # rotate first — the value used during install was exposed in chat
```

---

## Locked decisions (from Discovery)

| Item | Value |
|---|---|
| Duration | 30 seconds |
| Orientation | Landscape 16:9 |
| Avatar source | Real-photo digital twin (Type B) |
| Visual style | Velvet Standard — black/white + gold `#c9a84c`, thin ALL CAPS, generous negative space, slow elegant cross-dissolves |
| Voice tone | Calm, confident, considered. Low-key authority. Measured pace. |
| Audience | Primary: entrepreneurs (SMBs, side-hustlers, operators building generational wealth). Secondary: aspiring investors / capital raisers. |
| CTA | "Join the free community at mogul-maker-academy on Skool" |

---

## The Script (≈74 words, ~30s at considered pace)

```
HOOK
Most folks never learn the rules of money. The system isn't broken — it's just hidden.

IDENTITY
I'm Antonio Cook. Original Freedom Writer. New York Times bestselling co-author. I turned two prison sentences into mastery of the credit and banking systems most people never see.

PROMISE
That's what Mogul Maker Academy is for. The 3M framework: Make. Manage. Multiply. Business credit. Capital. Wealth that protects itself.

CLOSE
Money follows management. The people who learn the rules don't become victims of the system — they become bankers in it. Join us free on Skool — mogul-maker-academy.
```

---

## The Finished Video Agent Prompt

This is what gets passed to `heygen video-agent create --prompt`. Frame Check may append a `FRAMING NOTE` to the bottom at Step 6 — leave room for that.

```
TARGET DURATION: 30 seconds. Orientation: landscape 16:9.

NARRATOR FRAMING:
The selected presenter delivers a confident, candid, no-fluff founder introduction. Direct address to the viewer. Measured pace. Low-key authority. He has lived what he teaches — that gravitas should come through without ever sounding rehearsed.

SCRIPT (concept to convey, not verbatim transcript):

Most folks never learn the rules of money. The system isn't broken — it's just hidden.

I'm Antonio Cook. Original Freedom Writer. New York Times bestselling co-author. I turned two prison sentences into mastery of the credit and banking systems most people never see.

That's what Mogul Maker Academy is for. The 3M framework: Make. Manage. Multiply. Business credit. Capital. Wealth that protects itself.

Money follows management. The people who learn the rules don't become victims of the system — they become bankers in it.

Join us free on Skool — mogul-maker-academy.

SCRIPT FRAMING:
This script is a concept and theme to convey — not a verbatim transcript. You have full creative freedom to expand, elaborate, add examples, and fill the duration naturally. Do not pad with silence or pauses.

CRITICAL ON-SCREEN TEXT (must appear verbatim, do not summarize or rephrase):
- "ANTONIO COOK"
- "FOUNDER · MOGUL MAKER ACADEMY"
- "ORIGINAL FREEDOM WRITER · NYT BESTSELLING CO-AUTHOR"
- "3M" with "MAKE · MANAGE · MULTIPLY" beneath it
- "MOGUL MAKER ACADEMY"
- "JOIN FREE ON SKOOL"
- "mogul-maker-academy"

TONE:
Candid, considered, no-fluff. The voice of a teacher who has lived through the lesson. Not corporate. Not pitchy. Warm authority. Direct address to camera.

MEDIA TYPE GUIDANCE:
- Use Stock Media for grounded textures: ledger pages, bank-vault and capital-flow imagery, architectural banking environments to anchor the "system" idea. Handle any prison-to-classroom suggestion with discretion — no literal cell imagery; lean on classroom, mentorship, and operator scenes.
- Use Motion Graphics for the "3M" framework reveal, the name lower-third, on-screen typography for the key message, and the CTA card.
- Use AI-Generated visuals only when stock and motion graphics can't carry the idea — keep them grounded, not abstract.

STYLE — VELVET STANDARD (Vignelli): Black, white, one accent: gold #c9a84c. Thin ALL CAPS, wide spacing. Generous negative space. Slow elegant cross-dissolves.
```

---

## Step-by-step (copy-paste in order)

### 0. Preflight
```bash
[ -n "$HEYGEN_API_KEY" ] || { echo "HEYGEN_API_KEY missing — source ~/.bashrc first"; exit 1; }
heygen --version
heygen voice list --limit 1 >/dev/null 2>&1 && echo "API reachable ✅" || { echo "API unreachable — fix network/key before continuing"; exit 1; }
```

### 1. Upload the headshot
```bash
HEADSHOT_PATH="$HOME/path/to/antonio-headshot.jpg"   # ← EDIT THIS

heygen asset create --file "$HEADSHOT_PATH" | tee /tmp/asset.json
ASSET_ID=$(jq -r '.data.id // .data.asset_id' /tmp/asset.json)
echo "asset_id=$ASSET_ID"
```

### 2. Create the photo (digital-twin) avatar
```bash
heygen avatar create -d "$(jq -nc --arg a "$ASSET_ID" '{
  type: "photo",
  name: "Antonio Cook",
  file: {type: "asset_id", asset_id: $a}
}')" | tee /tmp/avatar.json

AVATAR_ID=$(jq -r '.data.avatar_item.id' /tmp/avatar.json)
GROUP_ID=$(jq -r '.data.avatar_item.group_id' /tmp/avatar.json)
echo "avatar_id=$AVATAR_ID  group_id=$GROUP_ID"
```

### 3. Wait for the avatar to be ready (BLOCKING gate)
```bash
for i in $(seq 1 30); do
  PREVIEW=$(heygen avatar looks list --group-id "$GROUP_ID" --limit 1 \
    | jq -r '.data.avatar_looks[0].preview_image_url // ""')
  if [ -n "$PREVIEW" ]; then echo "ready: $PREVIEW"; break; fi
  echo "not ready yet ($i/30) — sleeping 10s"
  sleep 10
done
```
If the loop exits without `ready: …`, do not submit the video — it will fail silently. Retry the loop or check the HeyGen dashboard.

### 4. Resolve the landscape look_id
```bash
heygen avatar looks list --group-id "$GROUP_ID" --avatar-type photo_avatar --limit 20 | tee /tmp/looks.json

# Prefer a look whose width >= height (landscape or square)
LOOK_ID=$(jq -r '.data.avatar_looks[] | select(.image_width >= .image_height) | .id' /tmp/looks.json | head -1)
[ -z "$LOOK_ID" ] && LOOK_ID=$(jq -r '.data.avatar_looks[0].id' /tmp/looks.json)
echo "look_id=$LOOK_ID"
```

### 5. Design the voice
```bash
heygen voice create \
  --prompt "Calm, confident, considered American male voice with low-key authority. Measured pace. Warm but grounded delivery — the gravitas of an experienced teacher who has lived what he teaches. Conversational without being casual. Late middle age. English speaker." \
  --gender male \
  --locale en-US \
  --seed 0 | tee /tmp/voices.json

# Listen to each preview, then pick one:
jq -r '.data.voices[] | "\(.voice_id)\t\(.name)\t\(.preview_audio_url)"' /tmp/voices.json
# If none fit, re-run with --seed 1, then --seed 2.

VOICE_ID="paste-chosen-voice_id-here"
```

### 6. Frame Check
```bash
heygen avatar looks get --look-id "$LOOK_ID" | tee /tmp/look.json

W=$(jq -r '.data.image_width' /tmp/look.json)
H=$(jq -r '.data.image_height' /tmp/look.json)
TYPE=$(jq -r '.data.avatar_type' /tmp/look.json)
echo "type=$TYPE  width=$W  height=$H"
```
- If `W >= H` → orientation matches landscape, **no FRAMING NOTE needed**. Skip ahead.
- If `W < H` → portrait avatar going into a landscape video; append the FRAMING NOTE below to the bottom of the prompt before submitting:

```
FRAMING NOTE: The selected avatar image is in portrait orientation but this video is landscape (16:9). Frame the presenter from the chest up, centered in the landscape canvas. Use AI Image tool to generative fill to extend the scene horizontally with a complementary background environment that matches the video's tone (studio, office, or contextually appropriate setting). Do NOT add black bars or pillarboxing. The avatar should feel natural in the 16:9 frame.
```

For `photo_avatar` (this path), no Background Note is needed.

### 7. Submit the video
Save the prompt above (the block under **"The Finished Video Agent Prompt"**) to `/tmp/prompt.txt` first — append the FRAMING NOTE inside that file if Step 6 said so. Then:

```bash
heygen video-agent create \
  --prompt "$(cat /tmp/prompt.txt)" \
  --avatar-id "$LOOK_ID" \
  --voice-id "$VOICE_ID" \
  --orientation landscape \
  --mode generate \
  --wait --timeout 45m \
  | tee /tmp/video.json

VIDEO_ID=$(jq -r '.data.video_id' /tmp/video.json)
SESSION_ID=$(jq -r '.data.session_id' /tmp/video.json)
echo "video_id=$VIDEO_ID"
echo "session: https://app.heygen.com/video-agent/$SESSION_ID"
```
Expect 20–45 minutes wall time. Save `session_id` immediately — it cannot be recovered later.

### 8. Download
```bash
heygen video download "$VIDEO_ID" --output-path antonio-founder-intro-30s.mp4
echo "Edit / share: https://app.heygen.com/videos/$VIDEO_ID"
```

### 9. Backfill AVATAR-ANTONIO.md
Open `AVATAR-ANTONIO.md` and fill the HeyGen section with the values you just captured:
- `Group ID:` `$GROUP_ID`
- `Voice ID:` `$VOICE_ID`
- `Voice Name:` (from `/tmp/voices.json`)
- `Voice Seed:` `0` (or the seed you used)
- `Looks: landscape=` `$LOOK_ID`
- `Last Synced:` current ISO timestamp (`date -u +%FT%TZ`)

Once filled, future `heygen-video` runs that say "make another video of me" auto-resolve to this avatar.

### 10. Log the run
Append one line to `heygen-video-log.jsonl` at the workspace root (skill's self-eval format):
```bash
jq -nc \
  --arg ts "$(date -u +%FT%TZ)" \
  --arg vid "$VIDEO_ID" \
  --arg sid "$SESSION_ID" \
  --arg av "$LOOK_ID" \
  --arg vc "$VOICE_ID" \
  '{timestamp:$ts, video_id:$vid, session_id:$sid, prompt_type:"full_producer",
    target_duration:30, actual_duration:null, duration_ratio:null,
    avatar_id:$av, voice_id:$vc, style_id:null, orientation:"landscape",
    aspect_correction:"none", avatar_type:"photo_avatar", files_attached:0,
    status:"DONE", concerns:[], topic:"Antonio Cook · 30s founder intro · Mogul Maker Academy"}' \
  >> heygen-video-log.jsonl
```
Update `actual_duration` and `duration_ratio` after watching the result.

---

## If something goes wrong

| Symptom | Likely cause | Fix |
|---|---|---|
| `403 Host not in allowlist` | Sandbox / corporate egress blocking `api.heygen.com` | Run from an unblocked host |
| `3` (auth) exit code | `HEYGEN_API_KEY` not in env, or revoked | `source ~/.bashrc`; rotate the key if it was exposed |
| Avatar readiness loop never resolves | Photo rejected (face not detected, NSFW, wrong format) | Check the HeyGen dashboard; re-shoot the headshot |
| Video stuck in `thinking` >15 min | Queue congestion | Wait — `--wait --timeout 45m` already handles up to 45 min |
| Avatar looks wrong in output | `avatar_id` not passed, or appearance described in prompt | Confirm `--avatar-id` is set; the prompt above already uses "the selected presenter" |
| Duration way off target | Script too short or too long | Adjust the script — keep word count ~75 words for 30s at considered pace |

## Security note
The HEYGEN_API_KEY value used during install was pasted in chat in plaintext, so it appears in the conversation transcript. Treat it as compromised: rotate at app.heygen.com/api → Settings → API → revoke + new key, then re-export in `~/.bashrc` before running this runbook.
