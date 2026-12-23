# Every picture on the site and in the film, one after another. Allow about two hours on a gaming laptop.
cd "$(dirname "$0")"; go() { node run.js "$@"; }
some() { for n in $(seq "$1" "$2"); do [ $((n % 3)) -ne 0 ] && echo "$n"; done | paste -sd,; }

# How each jarful of food lies. Slow the first time, then kept in cache/
node settle.mjs penne:1.81:7.22 beans:1.81:3.91 oats:1.81:5.57 lentils:1.81:3.91 rice:1.81:5.57 chickpeas:1.81:3.91 coffee:1.81:5.57 almonds:1.81:3.91

# The opening, wide and for phones, with the sign on and off
go hero '{"w":2880,"h":960,"spp":130,"wide":true,"exposure":1.62,"halo":1.4,"name":"final/hero-wide.png","off":"final/hero-wide-off.png"}'
go heroPhone '{"w":1170,"h":1000,"spp":130,"exposure":1.62,"halo":1.05,"name":"final/hero-phone.png","off":"final/hero-phone-off.png"}'

# The scrolling shelf, then the same shelf at every fill level
for r in "0 27" "28 55" "56 83" "84 109"; do go story "{\"only\":[$(seq -s, $r)],\"w\":1600,\"h\":900,\"spp\":28,\"dir\":\"story/\"}"; done
go levels '{"only":[5,4,3]}'; go levels '{"only":[2,1,0]}'

# Kits: one good picture each, then 21 angles to turn through
for k in starter standard family walkin; do
  go kit "{\"id\":\"$k\",\"w\":1000,\"h\":1200,\"spp\":90,\"dir\":\"final/kit-\"}"
  go kit "{\"id\":\"$k\",\"w\":720,\"h\":864,\"spp\":22,\"dir\":\"spin/\",\"turns\":[$(seq -s, -40 4 40)]}"
done

# The rest of the page
go along '{"w":2200,"h":1000,"spp":200,"name":"final/along.png"}'
go glow '{"w":1500,"h":1130,"spp":180,"name":"final/glow"}'
go parts '{"w":2200,"h":1240,"spp":120,"name":"final/parts.png"}'
go inside '{"w":2200,"h":1520,"spp":120,"name":"final/inside.png"}'

# The app: each jar at every level, what's on the second shelf and in the fridge, and the meals
go portraits '{"spp":36}'; go extras '{"spp":36}'; go meals '{"w":1000,"h":750,"spp":36}'

# The film: two more pictures between every pair above, and the last shot
for r in "1 59" "61 98" "100 143" "145 190" "191 236" "238 262"; do go story "{\"frames\":328,\"only\":[$(some $r)],\"w\":1600,\"h\":900,\"spp\":24,\"dir\":\"film/\"}"; done
go hero '{"w":2340,"h":1056,"spp":130,"wide":true,"aim":14.5,"fov":14.96,"exposure":1.62,"halo":1.4,"name":"final/film-end.png","off":"final/film-end-off.png"}'
