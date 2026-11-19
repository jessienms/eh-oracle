"""카드 텍스트(한국어 번역, {Skill} 토큰 포함) → 음성 합성용 문장.

- 테스트 표기 "(…{Observation}-1)" → ". 관찰력 마이너스 일 테스트."  (숫자로 끝나면 M1 목소리가 끝 음절을 삼키므로 '테스트'를 마지막에)
- 숫자 → 한국어: 개·장·칸·명 같은 단위 앞은 고유어(한 개, 두 장), 그 밖은 한자어(정신력 삼, 천구백이십육 년)
"""
import re

SKILLS = {'Lore': '지식', 'Influence': '영향력', 'Observation': '관찰력', 'Strength': '힘', 'Will': '의지'}
NATIVE_COUNTERS = ('개', '장', '칸', '명', '마리', '번', '가지')
NATIVE = {1: '한', 2: '두', 3: '세', 4: '네', 5: '다섯', 6: '여섯', 7: '일곱', 8: '여덟', 9: '아홉', 10: '열',
          11: '열한', 12: '열두', 13: '열세', 14: '열네', 15: '열다섯', 20: '스무'}
DIGITS = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구']


def sino(n: int) -> str:
    if n == 0:
        return '영'
    out = ''
    for value, unit in ((1000, '천'), (100, '백'), (10, '십')):
        q, n = divmod(n, value)
        if q:
            out += ('' if q == 1 else DIGITS[q]) + unit
    return out + DIGITS[n]


def number_words(s: str) -> str:
    def repl(m):
        n, space, counter = int(m.group(1)), m.group(2), m.group(3)
        if counter and counter.startswith(NATIVE_COUNTERS) and n in NATIVE:
            return f'{NATIVE[n]} {counter}'
        return f'{sino(n)}{space}{counter}'
    return re.sub(r'(\d+)(\s?)([가-힣]*)', repl, s)


def speech_text(s: str) -> str:
    def test(m):
        name = SKILLS[m.group(1)]
        mod = m.group(2)
        if mod:
            sign = '플러스' if mod.startswith('+') else '마이너스'
            return f'. {name} {sign} {sino(int(mod[1:]))} 테스트.'
        return f'. {name} 테스트.'
    s = s.replace('–', '-')
    s = re.sub(r'\s*\(\{(\w+)\}([+\-]\d+)?\)', test, s)
    s = re.sub(r'\{(\w+)\}', lambda m: SKILLS[m.group(1)], s)
    s = number_words(s)
    s = re.sub(r'\.\s*\.', '.', s)
    return s.strip()


if __name__ == '__main__':
    for t in ['단서 토큰 1개를 소비하지 않으면 정신력 3을 잃습니다.', '몰래 살펴봅니다({Observation}-1).',
              '주문 마법 카드 2장을 얻습니다. 3칸 이동합니다.', '1926년의 일입니다({Will}+1).', '{Lore}을 향상시킵니다.']:
        print(t, '→', speech_text(t))
