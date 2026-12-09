import { getStore } from '@netlify/blobs';
import { readFileSync } from 'node:fs';
const questions = JSON.parse(readFileSync(new URL('./questions.json', import.meta.url), 'utf8'));

export default async (req) => {
  try {
    const {room, team, n, choice} = await req.json();

    if (typeof room !== 'string' || !/^[a-zA-Z0-9-]{4,12}$/.test(room))
      return new Response('Invalid room', {status:400});

    const store = getStore({name:'qadam-shared-v2', consistency:'strong'});

    if (team !== undefined) {
      if (![0,1].includes(team) || !Number.isInteger(n) || n<1 || n>35 || ![0,1,2].includes(choice))
        return new Response('Invalid answer', {status:400});

      await store.setJSON(`${room}/${n}`, {
        team,
        correct:choice===questions[n-1][2]
      }, {onlyIfNew:true});
    }

    const states = [{},{}];
    const {blobs} = await store.list({prefix:room+'/'});

    await Promise.all(blobs.map(async ({key}) => {
      const num = Number(key.split('/')[1]);
      const entry = await store.get(key,{type:'json'});

      if (entry && [0,1].includes(entry.team) && Number.isInteger(num) && num>=1 && num<=35)
        states[entry.team][num] = entry.correct === true;
    }));

    return Response.json(states,{
      headers:{'Cache-Control':'no-store'}
    });

  } catch(e) {
    return new Response('Server error',{status:500});
  }
};
