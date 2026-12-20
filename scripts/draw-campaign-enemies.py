"""Rebuild Astra's original campaign opponents with the project’s Sharp dependency."""
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

out = Path(__file__).resolve().parents[1] / 'public/characters/battle'

def path(d, fill, stroke=None):
    return f'<path d="{d}" fill="{fill}"' + (f' stroke="{stroke}"' if stroke else '') + '/>'

def oval(x, y, w, h, fill):
    return f'<ellipse cx="{x}" cy="{y}" rx="{w}" ry="{h}" fill="{fill}"/>'

# Each clan has its own body plan, material, profile, and combat pose.
def sprout(i):
    return (path('M92 172Q52 176 40 219L70 230L100 221L122 182L144 179L147 221L183 231L211 218Q196 184 160 174Z','#665143')
        + path('M120 99Q93 68 101 31Q135 39 147 77Q155 39 192 28Q197 70 155 103Z','#a3ad59')
        + path('M110 78Q147 64 169 91Q197 115 175 160Q157 194 115 200Q56 197 50 151Q45 106 81 89Z','#829751')
        + path('M52 142Q27 112 21 139Q16 171 58 175M163 129Q204 107 223 126L226 149Q209 167 171 160Z','#a9ad60')
        + oval(106,128,23,29,'#ffe29c') + oval(114,130,7,14,'#49364a')
        + path('M132 160Q148 158 152 146','none','#59403f')
        + path('M84 179Q116 193 139 175M195 140L203 133','none','#d1be76'))

def prism(i):
    return (path('M47 185L28 214L44 231L85 233L102 203M152 202L153 234L204 233L230 222L208 185Z','#672c56')
        + path('M15 142L37 91L83 94L114 53L162 79L204 56L225 115L228 164L200 202L101 209L58 190Z','#b36f83')
        + path('M37 91L78 129L57 190L101 209L122 171L200 202L173 144L225 115M114 53L127 111L162 79L173 144L122 171L78 129L127 111Z','#cd8b8a')
        + path('M152 115L171 95L186 117L173 137Z','#fff0b4')
        + path('M196 131L217 134L244 158L240 180L218 189L190 169Z','#7f496a')
        + path('M91 121L98 72L124 26L136 57L127 108Z','#edb184'))

def rime(i):
    return (path('M66 187Q34 161 29 127Q46 122 69 139L82 120Q100 82 134 93Q152 52 181 53L181 83Q203 88 208 110L237 117L239 148L205 163Q187 193 154 203L140 231L108 229L99 215L83 227L47 220Z','#81acb6')
        + path('M53 154L70 165L75 190L97 204L91 227L50 221L49 205L29 197L33 171Z','#d9f0e6')
        + path('M118 109L145 87L164 92L156 110L169 116L164 135L182 139L155 168L125 154L111 135L92 135Z','#e0eece')
        + oval(178,113,9,12,'#314558')
        + path('M200 125Q220 131 235 127M205 149L213 159M149 192L156 170','none','#45627e')
        + path('M67 107L81 72L103 82L95 121M90 104L119 61L131 86L127 119Z','#ccf2eb'))

def ember(i):
    return (oval(80,202,57,33,'#633948') + oval(174,197,60,38,'#633948')
        + path('M23 143L63 113L109 91L153 99L212 100L236 135L224 181L36 192Z','#ad584b')
        + path('M50 157L36 125L56 96L83 98Q58 49 107 33Q103 58 131 69Q151 75 152 48Q201 65 182 106L180 148Z','#f99553')
        + path('M89 132L108 110L139 107L160 130L145 152L106 157Z','#65364f')
        + oval(129,130,14,12,'#ffdf78')
        + path('M174 122L196 103L233 106L242 121L241 146L197 154L183 146Z','#df8152')
        + path('M38 202L53 218L78 221L101 207L99 187L78 178L51 184Z M153 203L170 218L196 216L217 195L205 178L177 178Z','#957068')
        + path('M77 202L84 199M179 197L187 195','none','#ffd58a'))

def gale(i):
    return (path('M108 173Q56 139 23 42L63 69L59 34L107 78L112 50L145 114L175 128L213 108L240 135L219 170L177 180L139 211L106 207L85 222L61 218L90 196L55 189L47 169Z','#7779a5')
        + path('M100 147Q67 135 49 90L92 114L82 84L135 144Z','#a2a7c2')
        + path('M130 157L167 126L209 115L233 134L210 150L178 158L157 190L132 181Z','#e4c69a')
        + oval(189,130,11,8,'#503d5a')
        + path('M209 144L240 135L230 151L218 151Z','#f3ac75')
        + path('M107 205Q119 217 106 230L89 231M136 201Q150 214 139 224L124 227','none','#6b526f'))

def shade(i):
    return (path('M19 195Q43 197 49 172Q48 130 77 114Q79 76 118 63Q119 40 145 33Q138 51 153 63Q193 69 197 117Q224 132 207 177Q227 175 243 197Q184 232 141 213Q107 234 63 222Q29 223 19 195Z','#74567e')
        + path('M42 191Q68 173 76 144M181 151Q190 184 213 193','none','#b486a2')
        + path('M92 107Q117 79 157 87Q183 94 186 122Q179 151 147 159Q109 163 87 138Q79 125 92 107Z','#e6a8a1')
        + oval(146,125,14,23,'#5c3a66') + oval(150,119,6,7,'#fff1c7')
        + path('M86 170Q100 188 121 183M169 180Q180 173 189 166','none','#e4a2a9')
        + path('M48 210Q50 228 69 229M153 211Q158 234 182 230','none','#49384e'))

clans = [('sprout', sprout, '#fcdd87'), ('prism', prism, '#ffd49b'), ('rime', rime, '#cef5f0'),
         ('ember', ember, '#fdca80'), ('gale', gale, '#ecceb5'), ('shade', shade, '#f1bcb3')]
for name, draw, tint in clans:
    for i in range(1, 5):
        # Rank tiers also alter the outline: floating motes, shoulder crest, or taller ornament.
        rank = ['', path('M37 77L46 64L54 77L46 90Z', tint),
                path('M39 76L28 52L52 64L64 42L75 67L98 56L86 79Z', tint),
                path('M38 76L21 41L53 57L66 24L82 57L114 41L100 74Z', tint)][i - 1]
        dots = ''.join(f'<circle cx="{90 + j*13}" cy="189" r="3.5" fill="{tint}" stroke-width="2"/>' for j in range(i))
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><g stroke="#392538" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">{rank}{draw(i)}{dots}</g></svg>'
        with TemporaryDirectory() as d:
            source = Path(d) / 'sprite.svg'
            source.write_text(svg)
            run(['node', '-e', "require('sharp')(process.argv[1]).webp({quality:85}).toFile(process.argv[2])",
                 str(source), str(out / f'enemy_{name}_{i}.webp')], cwd=out.parents[2], check=True)
