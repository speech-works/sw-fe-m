/** One turn: the friend speaks, you pick a line and say it out loud, the friend answers. */
export interface Turn {
  says: string;
  /** Your line, then the friend's answer to it. */
  lines: [string, string][];
  /** The answer when you say it your own way. Nothing listens, so it must fit anything. */
  own: string;
}

// The founder approved these words on 27 Dec 2026 (round 140), except ROSA_BRINGS.leila.
export const ROSA_TALKS: Turn[][] = [
  [
    { says: "Hi, I'm Rosa. I own the small shop around the corner. Coffee?", lines: [["Yes, please", "I'll make you one. It's what I do best."], ["No, thank you", "That's fine. More for me."]], own: "Nice to meet you!" },
    { says: "A man asked me for purple socks today. I sell food!", lines: [["What did you tell him?", "To try the shoe shop."], ["Did you have any?", "No. But now I want a pair."]], own: "I'm still smiling about it." },
    { says: "When you can't find something in a shop, do you ask?", lines: [["No, I keep looking", "I do that too, in other shops."], ["Yes, I just ask", "Good. I like it when people ask me."]], own: "I see. Everyone does it their way." },
    { says: "Now ask me something. Anything you like.", lines: [["What time do you close?", "At eight. Later if we're talking."], ["How did you get the shop?", "It was my aunt's. I asked if I could run it."]], own: "Good question. Let me think about it." },
  ],
  [
    { says: "I ordered forty loaves of bread. Four hundred came.", lines: [["What will you do?", "Eat toast until spring."], ["Can I have one?", "Please. Take nine."]], own: "I know! Look at this place." },
    { says: "Now I have to call the baker, and I don't like that.", lines: [["Why not?", "He talks so fast on the phone!"], ["I don't like calls either", "Then there are two of us."]], own: "Thank you. That helps." },
    { says: "What should I say first?", lines: [["Hi, it's Rosa", "Simple. I like it."], ["I need your help", "Good. He likes to help."]], own: "I'll write that down." },
    { says: "Will you stay with me while I call him?", lines: [["Yes, I'm right here", "Thank you. It's ringing."], ["You can do it", "All right, here I go."]], own: "Okay. It's ringing." },
  ],
];

/** Rosa knows someone: she says who comes next. */
export const ROSA_BRINGS: Record<"sam" | "leila", Turn[]> = {
  sam: [
    { says: "A friend of mine came to the shop today. His name is Sam.", lines: [["What is he like?", "Nice suit, funny socks."], ["What did he buy?", "Chewing gum. It's always gum."]], own: "I think you'll like him." },
    { says: "He's a hiring manager. He decides who gets the job.", lines: [["I couldn't do that", "I said the same. He laughed."], ["I'd like that job", "Then ask him how he started."]], own: "I'll tell him that." },
    { says: "I told Sam about you.", lines: [["What did you say?", "That you ask good questions."], ["Oh no", "Don't worry. Only nice things!"]], own: "Only nice things!" },
    { says: "Would you like to meet him?", lines: [["Yes, please", "Good. He'll come by soon."], ["Not yet", "That's fine. He can wait."]], own: "I'll let him know." },
  ],
  leila: [
    { says: "A friend of mine came to the shop today. Her name is Leila.", lines: [["What is she like?", "Calm, and very funny."], ["What did she buy?", "Bread. Two loaves."]], own: "I think you'll like her." },
    { says: "She tells people that she stutters, in her own way.", lines: [["I couldn't do that", "She said the same once."], ["I'd like to do that", "Then ask her how she started."]], own: "I'll tell her that." },
    { says: "I told Leila about you.", lines: [["What did you say?", "That you ask good questions."], ["Oh no", "Don't worry. Only nice things!"]], own: "Only nice things!" },
    { says: "Would you like to meet her?", lines: [["Yes, please", "Good. She'll come by soon."], ["Not yet", "That's fine. She can wait."]], own: "I'll let her know." },
  ],
};

export const SAM_TALKS: Turn[][] = [
  [
    { says: "Hi, I'm Sam. I'm a hiring manager at a bank. And you?", lines: [["I'm looking for a job", "Then we have a lot to talk about."], ["I have a job I like", "Good. I like mine too."]], own: "Nice to meet you." },
    { says: "How do you feel about job interviews?", lines: [["They make me nervous", "Me too, and I ask the questions!"], ["They're mostly okay", "I'm glad to hear that."]], own: "Thanks for telling me." },
    { says: "Do you know what I remember after an interview?", lines: [["No, tell me", "What people said. Not how fast they said it."], ["The answers?", "Yes. Not how fast people said them."]], own: "What people said. Not how fast they said it." },
    { says: "Now you ask me a question.", lines: [["What do you ask first?", "\"Tell me about yourself.\" Every time."], ["Do people ever pause?", "All the time. I just wait."]], own: "Good question. Let me think about it." },
  ],
  [
    { says: "Let's practise one question. Tell me about yourself.", lines: [["I'd start with my work", "Good place to start. It can be short."], ["Can I have a second?", "Of course. I'm not in a hurry."]], own: "Thanks. I'd like to hear more." },
    { says: "What would you like me to ask you about?", lines: [["Something I'm proud of", "Good. I'd ask about that first."], ["Something I learned", "I like those stories best."]], own: "Good. I'd ask about that." },
    { says: "Someone said \"I don't know\" in an interview today.", lines: [["Did they get the job?", "They're coming back on Friday."], ["I'd be scared to say that", "They were too. But it was honest."]], own: "I liked that it was honest." },
    { says: "I have to go. My next interview is at two.", lines: [["Bye, Sam", "Bye! Next time, bring me a question."], ["Good luck today", "Thanks. I need it too."]], own: "Thanks. See you soon!" },
  ],
  [
    { says: "There was a long pause in my interview today.", lines: [["Who went quiet?", "I did. I forgot my question."], ["What did you do?", "I waited, and the question came back."]], own: "It was me. I forgot my question." },
    { says: "Do pauses bother you when you talk?", lines: [["Yes, a lot", "They bothered me for years, too."], ["Some days", "Same for me."]], own: "I understand." },
    { says: "What helps you when you pause?", lines: [["When people just wait", "Then I'll wait."], ["Saying \"one moment\"", "Say it any time. I'll wait."]], own: "Thanks. I'll remember that." },
    { says: "Your turn. Ask me something.", lines: [["Were you ever late for work?", "Once. So I bought the watch I gave you."], ["What's the best part of your job?", "Calling someone to say \"you got the job\"."]], own: "Good one. Nobody asks me that." },
  ],
];

export const LEILA_TALKS: Turn[][] = [
  [
    { says: "Hi, I'm Leila. I stutter, so some words may take me longer.", lines: [["Hi Leila. I stutter too", "Then you know what it's like."], ["Nice to meet you", "You too!"]], own: "Good to meet you." },
    { says: "Do you tell people that you stutter?", lines: [["Some people", "Me too. I choose who."], ["Not yet", "That's okay. You decide who knows."]], own: "You decide who knows." },
    { says: "Last week I told my team at work that I stutter.", lines: [["What did you say?", "\"I stutter. Now, about Monday's plan.\""], ["What did they do?", "They nodded. Then we had lunch."]], own: "It took me a while to do it." },
    { says: "What would you like people to know about your stutter?", lines: [["Let me finish my words", "Good one. I may say that too."], ["I know what I want to say", "Yes! Exactly."]], own: "I wish more people knew that." },
  ],
  [
    { says: "I have a new neighbour. We met today.", lines: [["Did you say you stutter?", "Not this time. I just said hi."], ["What are they like?", "They play loud music. Nice dog, though."]], own: "They have a very nice dog." },
    { says: "Do you always want to tell people that you stutter?", lines: [["No, not always", "Same. Some days I just want to buy bread."], ["I'd like to more often", "You can start with one person."]], own: "I understand." },
    { says: "If you told just one person, who would it be?", lines: [["Someone I trust", "That's who I told first, too."], ["A stranger", "I did that once, on a bus!"]], own: "Good choice." },
    { says: "What would you say to them?", lines: [["I stutter, just so you know", "Short and clear. I like it."], ["I'm not sure yet", "I changed my words ten times."]], own: "Good. Those are your own words." },
  ],
  [
    { says: "I told my neighbour that I stutter.", lines: [["How did it go?", "They said \"okay\". Then the dog ate my bread."], ["Were you nervous?", "Yes. I said it anyway."]], own: "They said \"okay\". That was all." },
    { says: "Someone told me to \"just slow down\" today.", lines: [["People tell me that too", "Everyone has a tip!"], ["What did you say to them?", "\"It helps more if you just listen.\""]], own: "I know. It happens a lot." },
    { says: "What helps you most when you talk?", lines: [["When people wait", "Yes! And put their phone away."], ["When it's no big deal", "Yes. Then we're just talking."]], own: "I'll remember that." },
    { says: "Want to say hi to someone today?", lines: [["Yes, I will", "Say hi from me too."], ["Not today", "Then just say it to me. Hi!"]], own: "Hi from me too!" },
  ],
];
