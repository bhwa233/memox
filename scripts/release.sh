#!/usr/bin/env bash
set -euo pipefail

if [[ -n $(git status --porcelain) ]]; then
  echo '请先提交工作区改动，确保发布标签对应实际构建的代码。' >&2
  exit 1
fi
commit=$(git rev-parse HEAD)
git fetch origin --tags
export NEXT_PUBLIC_RELEASE_TIME="$(TZ=Asia/Shanghai date '+%Y-%m-%d %H:%M')"
day=${NEXT_PUBLIC_RELEASE_TIME% *}
day=${day//-/.}
tags=$(git tag --list "$day.*")
last=0
for tag in $tags; do
  number=${tag#"$day."}
  if [[ $number =~ ^[0-9]+$ ]] && (( 10#$number > last )); then
    last=$((10#$number))
  fi
done
printf -v version '%s.%02d' "$day" "$((last + 1))"
export NEXT_PUBLIC_RELEASE_VERSION="$version"
echo "MemoX $version ($NEXT_PUBLIC_RELEASE_TIME UTC+8)"

opennextjs-cloudflare build
opennextjs-cloudflare deploy
git tag -a "$version" "$commit" -m "MemoX $version ($NEXT_PUBLIC_RELEASE_TIME UTC+8)"
git push origin "refs/tags/$version"
