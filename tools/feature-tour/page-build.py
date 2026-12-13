"""Rebuilds the tour page data (both languages) from the built segments and web parts."""
import re, subprocess, json
S = '/tmp/claude-0/-home-user/65c5eccb-2c13-5a46-9617-a2e20f417c28/scratchpad'; T = S + '/tour'; D = S + '/vercel-tour'
dur = lambda f: float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout)
def seg_starts(d):
    segs = [l.split("'")[1] for l in open(f'{T}/{d}/list.txt').read().strip().split('\n')]; st = []; t = 0
    for f in segs: st.append(round(t)); t += dur(f'{T}/{d}/{f}')
    return st, int(t)
idx = [0, 1, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 19, 21, 22, 23, 25, 26, 27]
EN = [['Introduction', 'What DC Forest is'], ['Getting in', 'Passes, PINs and the Command Chief'], ['Today', 'Needs attention, who is out, who has not moved'],
 ['One person', 'Their day, stops, week, actions'], ['Dashboard', 'Fleet at a glance, status strip, fleet table'], ['Staff directory', 'Cards with photos and number plates'],
 ['Alerts, activity log and reports', 'Download or print'], ['Live map', 'Everyone by name; tap for their route'], ['Places', 'Nurseries and circles'],
 ['Who goes where', 'Nursery, duty days and hours, Watch'], ['Staff phones', 'Passes, Test buzz, alerts for the officer in charge'], ['Rules', 'Stop length, answer time, buzzer'],
 ['Staff phone app', 'The buzzer and recorded reasons'], ['Stops and reasons', 'Accept or follow up'], ['Daily summary', '6 pm report and arrivals'], ['Ask', 'Questions in plain words'],
 ['Command Chief', "Majid Shamrez's page"], ['Command Centre', 'Briefing, tour controls, Day in 30 seconds'], ['On a phone', 'The same briefing on a phone'], ['Reviewer notes', 'Pin a note anywhere']]
UR = [['تعارف', 'DC Forest کیا ہے'], ['داخلہ', 'پاس، PIN اور کمانڈ چیف'], ['آج', 'توجہ طلب، کون باہر ہے، کون نہیں ہلا'],
 ['ایک فرد', 'اس کا دن، رکنا، ہفتہ، فوری بٹن'], ['ڈیش بورڈ', 'بیڑا ایک نظر میں، حالت کی پٹی، بیڑے کی جدول'], ['اسٹاف ڈائریکٹری', 'تصویروں اور نمبر پلیٹ والے کارڈ'],
 ['الرٹس، ایکٹیویٹی لاگ اور رپورٹس', 'ڈاؤن لوڈ یا پرنٹ'], ['لائیو نقشہ', 'ہر شخص نام سے؛ ٹیپ کریں تو راستہ'], ['مقامات', 'نرسریاں اور دائرے'], ['کون کہاں جائے گا', 'نرسری، ڈیوٹی دن اور اوقات، Watch'],
 ['اسٹاف فون', 'پاس، Test buzz، انچارج افسر کے لیے الرٹ'], ['قواعد', 'رکنے کا وقت، جواب کا وقت، بزر'], ['اسٹاف کی فون ایپ', 'بزر اور ریکارڈ کی ہوئی وجوہات'], ['رکنے اور وجوہات', 'منظور کریں یا پیچھا کریں'],
 ['روزانہ خلاصہ', 'شام چھ بجے کی رپورٹ اور پہنچنے کے اوقات'], ['سوال پوچھیں', 'عام الفاظ میں سوال'], ['کمانڈ چیف', 'ماجد شمریز صاحب کا صفحہ'], ['کمانڈ سنٹر', 'بریفنگ، ٹور کے بٹن، تیس سیکنڈ میں دن'],
 ['فون پر', 'یہی بریفنگ فون پر'], ['ریویو نوٹس', 'کہیں بھی نوٹ لگائیں']]
def parts(prefix):
    ps, st, t = [], [], 0
    for i in range(8):
        try: d = dur(f'{D}/{prefix}{i}.mp4')
        except Exception: break
        if d <= 0: break
        ps.append(f'{prefix}{i}.mp4'); st.append(round(t, 2)); t += d
    return ps, st
en_st, en_t = seg_starts('seg'); ur_st, ur_t = seg_starts('seg-ur'); ep, es = parts('part'); upr, us = parts('ur')
data = {'en': {'parts': ep, 'starts': es, 'total': en_t, 'ch': [[en_st[k]] + c for k, c in zip(idx, EN)]},
        'ur': {'parts': upr, 'starts': us, 'total': ur_t, 'ch': [[ur_st[k]] + c for k, c in zip(idx, UR)]}}
h = open(D + '/index.html').read()
h = re.sub(r'  var DATA = .*?;\n', lambda m: '  var DATA = ' + json.dumps(data, ensure_ascii=False) + ';\n', h, count=1, flags=re.S)
open(D + '/index.html', 'w').write(h); print({k: (len(v['parts']), v['total'], len(v['ch'])) for k, v in data.items()})
