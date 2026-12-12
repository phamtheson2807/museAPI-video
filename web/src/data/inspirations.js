/**
 * Kho cảm hứng: tổng hợp từ Awesome-muse-video-prompts-and-skills
 * https://github.com/imagineVid/Awesome-muse-video-prompts-and-skills
 *
 * Giữ nguyên prompt tiếng Anh (Muse Video nhận tiếng Anh ổn định nhất), tiêu đề & mô tả tiếng Việt.
 */

export const SCENES = [
  {
    id: 'all',
    title: 'Tất cả gợi ý',
    desc: 'Chọn mẫu có sẵn, dùng ngay',
    grad: 'from-emerald-500/25 to-teal-700/10',
  },
  {
    id: 'story',
    title: 'Phim ngắn cốt truyện',
    desc: 'Phân cảnh, chuyển máy, kể chuyện',
    grad: 'from-sky-500/25 to-blue-700/10',
  },
  {
    id: 'commercial',
    title: 'Quảng cáo sản phẩm',
    desc: 'Nhịp thương mại, cận cảnh sản phẩm',
    grad: 'from-violet-500/25 to-indigo-700/10',
  },
  {
    id: 'motion',
    title: 'Vật lý & hoạt họa',
    desc: 'Chuyển động, trọng lực, nhất quán chủ thể',
    grad: 'from-amber-500/25 to-orange-700/10',
  },
  {
    id: 'pov',
    title: 'Góc nhìn thứ nhất (POV)',
    desc: 'Nhập vai, ngôn ngữ ống kính',
    grad: 'from-rose-500/25 to-pink-700/10',
  },
];

export const FORMULA = {
  pattern: '[DURATION + ASPECT RATIO]. [SUBJECT] performs [VISIBLE ACTION] in [SETTING]. Camera: [FRAMING + MOVE]. Beats: [TIMED ACTIONS]. Audio: [DIALOGUE + FOLEY + AMBIENCE]. Preserve: [IDENTITY / PRODUCT / LAYOUT]. Avoid: [FAILURE MODES].',
  rules: [
    { k: 'Bắt đầu từ văn bản hoặc ảnh đầu', v: 'Mô tả bối cảnh bằng một câu hoặc tạo chuyển động từ ảnh bố cục sẵn có' },
    { k: 'Mô tả hành động nhìn thấy được', v: 'Nêu rõ vị trí đứng, quán tính, tương tác vật thể và kết quả vật lý' },
    { k: 'Viết theo nhịp, không tóm tắt chung', v: 'Chia mốc thời gian hoặc chuỗi động tác ngắn để nhịp chuyển cảnh rõ ràng' },
    { k: 'Kèm âm thanh', v: 'Thoại, tiếng môi trường, nhạc nền hoặc hiệu ứng âm thanh giúp cảnh sống động' },
    { k: 'Khóa số lượng và danh tính', v: 'Chỉ rõ chủ thể, khuôn mặt, vật thể và quan hệ không gian cần giữ nguyên' },
    { k: 'Bảo vệ tính liên tục', v: 'Ghi rõ khuôn mặt, hình dáng sản phẩm, trang phục và hậu cảnh không được biến dạng' },
  ],
};

export const INSPIRATIONS = [
  {
    id: 'elephant',
    scene: 'story',
    title: 'Chú voi lạc vào bữa tiệc tối',
    tags: ['Cảnh phức tạp', 'Hài hước', 'Tỉ lệ'],
    duration: 10,
    size: '16:9',
    source: 'Alexandr Wang · Meta Preview',
    prompt:
      'A photorealistic elephant stands improbably inside a small, warmly lit dining room during a formal dinner party. Six adults sit around a table with roast dinner, candles, flowers, and wine glasses. The elephant fills the back of the room without breaking the walls or furniture; its trunk reaches forward as the guests notice it and react with restrained surprise, then laughter. One continuous eye-level shot with subtle handheld drift, natural eyelines, believable contact shadows, consistent elephant scale, warm practical lamps, room tone, quiet cutlery, chair movement, and a soft elephant breath. No cuts, no duplicated guests, no changing table layout.',
  },
  {
    id: 'juggle',
    scene: 'story',
    title: 'Tung hứng bốn quả cam bị rớt',
    tags: ['Đếm số lượng', 'Hài hước', 'Âm thanh'],
    duration: 10,
    size: '16:9',
    source: 'Meta AI · Official Preview',
    prompt:
      'A man juggles three oranges, adds a fourth, drops them all, and takes a bow anyway. Warm natural morning light, gentle slow motion. A single continuous approximately 10-second moment with a clear beginning, turn, and payoff. AUDIO: quiet room tone with crisp foley. Photorealistic, natural lighting and physics, believable real-world footage. Not a cartoon, not stylized.',
  },
  {
    id: 'ducklings',
    scene: 'story',
    title: 'Năm chú vịt con leo bậc thềm',
    tags: ['Giữ đúng số lượng', 'Liên tục', 'Vượt chướng ngại'],
    duration: 10,
    size: '16:9',
    source: 'Meta AI · Official Preview',
    prompt:
      'A mother duck leads a line of exactly FIVE ducklings toward a curb; the fifth and smallest duckling struggles at the step, then hops up to rejoin the others. There are exactly five ducklings in total — the same five throughout the entire video. Never add, remove, duplicate, or change the number of ducklings; keep all five visible and consistent from start to finish. Cozy indoor lamplight, authentic home-video look, slightly imperfect handheld framing with natural shake. One continuous approximately 10-second moment with a clear beginning, obstacle, and payoff. Audio: soft webbed footsteps, tiny chirps, room tone, a small scrape at the curb, then a bright chirp when the last duckling succeeds.',
  },
  {
    id: 'courier',
    scene: 'story',
    title: 'Shipper chạy nước rút dưới mưa',
    tags: ['Hành động', 'Đồng bộ âm thanh', 'Vật lý'],
    duration: 8,
    size: '16:9',
    source: 'AI at Meta · Official',
    prompt:
      'Create an 8-second photorealistic video that tests prompt adherence, visual fidelity, temporal consistency, audio-video synchronization, and physically accurate fast motion. A courier sprints through a rain-slick urban plaza, vaults a low barrier, and slides to a stop beside a ringing bicycle bell. Keep the same subject, clothing, architecture, lighting, and wet-ground geometry throughout one continuous shot. Sync footsteps, fabric movement, water splashes, and the bell with visible actions. Use a stabilized handheld camera move with believable inertia, contact, and motion blur. No cuts, duplicated limbs, geometry drift, invented captions, or watermarks.',
  },
  {
    id: 'blushfizz',
    scene: 'commercial',
    title: 'Quảng cáo nước chanh hồng có ga',
    tags: ['Sản phẩm', 'Giữ nhãn chai', 'Chất lỏng'],
    duration: 10,
    size: '16:9',
    source: 'Ishan Misra · Meta Official',
    prompt:
      'Create a bright ten-second tabletop commercial for a fictional sparkling pink lemonade named "BLUSH FIZZ". Open on a cold glass bottle lying diagonally in crushed ice with lemon halves, raspberries, mint leaves, pale rose petals, and condensation beads. Keep the cream label and the exact words "BLUSH FIZZ" and "SPARKLING LEMONADE" readable and unchanged. Cut to a side macro shot as the bottle tilts and pours translucent blush-pink lemonade into a clear highball glass filled with ice, lemon slices, raspberries, and mint. Show a continuous liquid stream, rising bubbles, realistic refraction, wet glass, and small splashes without changing the bottle or garnish count. Finish on a close hero shot of the full sparkling glass with a lemon wheel, raspberry, mint sprig, and the same fictional logo in the lower right. Soft pink and mint studio set, high-key diffused light, shallow depth of field, smooth product-camera motion, crisp pour and fizz sounds, no hands or people, no warped label, no extra text, no duplicate fruit.',
  },
  {
    id: 'panda',
    scene: 'motion',
    title: 'Gấu trúc con lăn xuống đồi cỏ',
    tags: ['Động vật', 'Quán tính', 'Nhất quán khuôn mặt'],
    duration: 8,
    size: '16:9',
    source: 'Chris · Meta Preview',
    prompt:
      'Create an 8-second photorealistic nature video of a baby panda tumbling gently down a soft grassy slope in a bright meadow. Keep the panda\u2019s facial features, fur pattern, body proportions, and eye line consistent through every movement. Start with a medium close-up as it loses balance and rolls naturally, then follow with a low, slightly wider camera move as it settles on the grass and looks toward the lens. Preserve one continuous meadow geography, stable daylight, believable contact with the ground, soft fur motion, and realistic inertia. Use clean natural ambience: light wind, grass rustle, small impacts, and a quiet panda vocalization. No cuts, morphing, duplicated animals, floating limbs, text, subtitles, or watermarks.',
  },
  {
    id: 'bernoulli',
    scene: 'motion',
    title: 'Nguyên lý Bernoulli (Stop-motion)',
    tags: ['Giáo dục', 'Stop-motion', 'Đạo cụ nhất quán'],
    duration: 10,
    size: '16:9',
    source: 'Ishan Misra · Meta Official',
    prompt:
      'Create a 12-second stop-motion educational video explaining the Bernoulli principle on a handcrafted classroom table. Use paper arrows, labeled pressure cards, a narrow paper channel, a lightweight ball, and two suspended paper strips. Begin with a top-down view of slow airflow and wide-spaced arrows marked "LOW SPEED / HIGH PRESSURE." Compress the channel so the arrows move faster and replace the cards with "HIGH SPEED / LOW PRESSURE." Cut to the two paper strips lifting toward each other as air passes between them, then show the lightweight ball hovering in a rising stream. Keep every prop materially consistent and move it in small tactile increments. Warm desk lamp, paper texture, clean English labels, locked overhead and close side angles, gentle tick-and-whoosh Foley, no hands, no extra equations, no warped text.',
  },
  {
    id: 'pond',
    scene: 'pov',
    title: 'Dạo bước đêm bên hồ đóng băng',
    tags: ['Góc nhìn thứ nhất', 'Không khí', 'Đêm tuyết'],
    duration: 10,
    size: '16:9',
    source: 'Meta AI · Official Preview',
    prompt:
      'First-person point of view strolling along the edge of a small half-frozen pond in a snowy suburban park at night. Snow-dusted reeds and cattails line the bank; fresh snow falls gently. Warm orange lamplight reflects softly on the dark open water. Serene and peaceful, with quiet nature sounds: the faint trickle of unfrozen water, a soft breeze through the reeds, distant snow-muffled stillness, and gentle footsteps in the snow. Natural handheld walking camera, cinematic, meditative.',
  },
  {
    id: 'panda2',
    scene: 'motion',
    title: 'Gấu trúc lăn tròn (bản ngắn gọn)',
    tags: ['Prompt tối giản', 'Vật lý'],
    duration: 5,
    size: '16:9',
    source: 'Meta Superintelligence Labs',
    prompt: 'A baby panda tumbling head over heels down a small grassy slope.',
  },
];

export function inspirationsByScene(sceneId) {
  if (!sceneId || sceneId === 'all') return INSPIRATIONS;
  return INSPIRATIONS.filter((i) => i.scene === sceneId);
}
