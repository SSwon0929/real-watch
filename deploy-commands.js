import 'dotenv/config'
import { REST, Routes, SlashCommandBuilder } from 'discord.js'

const cmd = new SlashCommandBuilder()
  .setName('tag')
  .setNameLocalizations({ ko: '태그' })
  .setDescription('닉네임 앞에 태그 버튼 패널 생성')
  .setDescriptionLocalizations({ ko: '닉네임 앞에 태그 버튼 패널 생성' })
  .addStringOption(opt =>
    opt.setName('prefix')
       .setNameLocalizations({ ko: '접두사' })
       .setDescription('예: [관전]')
       .setDescriptionLocalizations({ ko: '예: [관전]' })
       .setRequired(true)
  )

const commands = [cmd.toJSON()]

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN)
await rest.put(Routes.applicationCommands(process.env.APPLICATION_ID), { body: commands })
console.log('✅ Slash commands registered for tag/태그.')
