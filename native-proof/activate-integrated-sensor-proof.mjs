// Only applied once the actual Watch and strap sources have been merged.
import {readFileSync,writeFileSync} from 'node:fs';
const f='.github/workflows/native-product-isolation-proof.yml';
let s=readFileSync(f,'utf8');
function one(old,next){if(s.includes(next))return;if(s.split(old).length!==2)throw Error('Unexpected proof anchor');s=s.replace(old,next);}
one('branches: [fighter-native-beta-identity]','branches: [fighter-native-beta-identity, fighter-native-sensor-recovery]');
one('  separate-native-apps:\n','  sensor-swift-contracts:\n    if: github.ref_name == \'fighter-native-sensor-recovery\'\n    runs-on: macos-26\n    timeout-minutes: 20\n    steps:\n      - uses: actions/checkout@v5\n        with:\n          persist-credentials: false\n      - name: Check native strap and Watch packet/diagnostic contracts\n        run: |\n          set -euo pipefail\n          swiftc ios/App/App/FighterWorkoutHeartRateProof.swift native-proof/workout-hr/main.swift -o "$RUNNER_TEMP/strap-proof"\n          "$RUNNER_TEMP/strap-proof"\n          swiftc ios/App/Shared/FighterWristTrial.swift ios/App/Shared/FighterWatchPacket.swift native-proof/WatchPacketProof.swift -o "$RUNNER_TEMP/watch-proof"\n          "$RUNNER_TEMP/watch-proof"\n  separate-native-apps:\n');
one('python3 native-proof/verify-product.py "$app" "$variant" "$version" --commit "$GITHUB_SHA"','watchflags=()\n            if [[ -f ios/App/FighterWatch/Info.plist ]]; then watchflags=(--require-watch); fi\n            python3 native-proof/verify-product.py "$app" "$variant" "$version" --commit "$GITHUB_SHA" "${watchflags[@]}"');
writeFileSync(f,s);console.log('Integrated native sensor proof configured.');
