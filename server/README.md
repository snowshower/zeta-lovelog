# 러브로그 AI 탐지 서버

확장 프로그램이 보낸 새 답 하나를 Claude Haiku 5.5에 보내고, 누가 어떤 행동을 했는지만 돌려주는 Vercel 함수입니다. API 키와 초대 코드는 Vercel 환경 변수에만 저장합니다.

이미 배포한 서버가 연결되어 있으므로, 확장 프로그램을 쓰기만 할 때는 이 과정이 필요하지 않습니다.

## 배포

PowerShell로 `server` 폴더를 열고 차례로 실행합니다.

```powershell
npx.cmd vercel link
npx.cmd vercel env add ANTHROPIC_API_KEY production
npx.cmd vercel env add INVITE_CODES production
npx.cmd vercel --prod
```

배포한 주소 뒤에 `/api/detect`를 붙여 `extension/lib/config.js`의 `aiEndpoint`에 적고, 확장 프로그램을 다시 로드합니다.

## 환경 변수

| 이름 | 값 |
|---|---|
| `ANTHROPIC_API_KEY` | Claude Console에서 만든 키입니다 |
| `INVITE_CODES` | `코드:하루횟수`를 쉼표로 이어 씁니다. 예: `abcd1234:300,efgh5678:100`. 횟수를 빼면 300번입니다. 비어 있으면 아무도 쓸 수 없습니다 |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | 선택 사항입니다. Upstash Redis 주소와 토큰을 넣습니다 |

환경 변수를 바꾸면 다시 배포해야 적용됩니다. 코드를 끄려면 `INVITE_CODES`에서 지우고 다시 배포합니다.

## 제한

- 한 번에 12,000자까지 받습니다. 같은 코드와 접속 주소에서는 1분에 20번까지 받습니다.
- Upstash Redis가 없으면 하루 횟수를 서버의 메모리에서 셉니다. 서버가 새로 뜨거나 여러 개로 늘면 처음부터 다시 세므로 정확하지 않습니다. 비용은 Console의 충전 금액으로 제한하고, 자동 충전은 꺼 둡니다.
- 대화 내용은 저장하지 않습니다. 실패했을 때도 오류 이름과 상태 번호만 로그에 남깁니다.
