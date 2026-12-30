export default {
  recipient: 'Cậu',
  sender: 'Tiny',
  dialogue: [
    'Psst... Cậu ơi!',
    '2026 sắp trở thành một kỷ niệm rồi đó.',
    'Cậu có muốn cùng Tiny bước sang năm 2027 không?',
  ],
  reflections: [
    'Cảm ơn vì đã cố gắng suốt một năm qua.',
    'Dù 2026 có vui hay buồn...',
    'Cậu cũng đã làm rất tốt rồi.',
    'Những điều chưa trọn vẹn, hãy để lại phía sau nhé.',
  ],
  letter: [
    'Chúc cậu một năm 2027 thật dịu dàng.',
    'Mong những điều cậu đang cố gắng sẽ có kết quả xứng đáng.',
    'Mong cậu gặp được những người tử tế, có thêm nhiều kỷ niệm đẹp và luôn giữ được nụ cười của mình.',
    'Những chuyện không vui của năm cũ thì để lại ở 2026 nhé.',
    'Năm mới rồi, hãy yêu thương bản thân nhiều hơn.',
    'Happy New Year 2027!',
  ],
  memories: [
    { src: './assets/images/memories.webp', position: 0, alt: 'Bình minh trên những lớp đồi phủ sương ở Đà Lạt', caption: 'Những sớm bình yên' },
    { src: './assets/images/memories.webp', position: 1, alt: 'Ánh đèn lồng vàng trên phố Hội An', caption: 'Những đêm rực rỡ' },
    { src: './assets/images/memories.webp', position: 2, alt: 'Hoàng hôn hồng trên bãi biển', caption: 'Những ngày rong ruổi' },
  ],
  music: { src: './assets/audio/spring-in-bloom.mp3', volume: .46 },
  countdown: {
    target: '2027-01-01T00:00:00+07:00',
    experienceSeconds: 10,
    defaultMode: 'real',
    allowExperience: true,
  },
  colors: {
    midnight: '#080B1E',
    purple: '#1B1640',
    gold: '#F5D78E',
    cream: '#FFF7E8',
    pink: '#F5A9C8',
  },
};
