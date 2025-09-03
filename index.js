
import 'dotenv/config'
import {
  Client, GatewayIntentBits, Partials, Events,
  PermissionFlagsBits, ButtonBuilder, ButtonStyle,
  ActionRowBuilder, EmbedBuilder
} from 'discord.js'
import { getOriginal, setOriginalIfAbsent, clearOriginal } from './db.js'

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  partials: [Partials.GuildMember, Partials.User]
})

client.once(Events.ClientReady, () => {
  console.log(`✅ Ready as ${client.user.tag}`)
})

// 권한 유틸 (다른 사람 닉 바꾸려면 클릭러에게 ManageNicknames 필요)
async function canControl(ix, targetMember) {
  const clicker = await ix.guild.members.fetch(ix.user.id)
  if (clicker.id === targetMember.id) return true
  return clicker.permissions.has(PermissionFlagsBits.ManageNicknames)
}

// 커스텀ID
const enc = (s) => Buffer.from(s, 'utf8').toString('base64')
const dec = (b) => { try { return Buffer.from(b, 'base64').toString('utf8') } catch { return '' } }
// 기존: 대상 고정 패널 (apply/reset 대상ID 포함)
const makeIdApply = (gid, uid, b64) => `wt|apply|${gid}|${uid}|${b64}`
const makeIdReset = (gid, uid)       => `wt|reset|${gid}|${uid}`
// 새: 셀프 서비스 패널 (누구나 눌러서 "본인"에게 적용)
const makeIdApplySelf = (gid, b64)   => `wt|applyself|${gid}|${b64}`
const makeIdResetSelf = (gid)        => `wt|resetself|${gid}`

// 닉네임 변경/초기화
async function applyPrefix(targetMember, prefix) {
  const currentNick = targetMember.nickname
  const display = currentNick ?? targetMember.user.username
  if (display.startsWith(prefix)) {
    return { ok: false, msg: `이미 \`${prefix}\`가 적용되어 있어요.` }
  }
  setOriginalIfAbsent.run(targetMember.guild.id, targetMember.id, currentNick)
  const newNick = (prefix + display).slice(0, 32)
  try {
    await targetMember.setNickname(newNick, `watch-tag apply`)
    return { ok: true, msg: `✅ 닉네임 적용: \`${newNick}\`` }
  } catch {
    return { ok: false, msg: `변경 실패: 권한/역할 위계 또는 길이 제한을 확인하세요.` }
  }
}

async function resetNick(targetMember) {
  const row = getOriginal.get(targetMember.guild.id, targetMember.id)
  const original = row ? row.original_nick : null
  try {
    await targetMember.setNickname(original, `watch-tag reset`)
    clearOriginal.run(targetMember.guild.id, targetMember.id)
    return { ok: true, msg: `🔄 닉네임 초기화 완료${original ? `: \`${original}\`` : ''}` }
  } catch {
    return { ok: false, msg: `초기화 실패: 권한/역할 위계 문제일 수 있어요.` }
  }
}

client.on(Events.InteractionCreate, async (ix) => {
  // /tag (/태그): 공개 패널 + "셀프 서비스" 버튼 (누구나 본인에게 적용)
  if (ix.isChatInputCommand() && ix.commandName === 'tag') {
    const prefix = ix.options.getString('prefix', true)

    const applySelfBtn = new ButtonBuilder()
      .setCustomId(makeIdApplySelf(ix.guild.id, enc(prefix)))
      .setLabel(`내 닉에 적용: ${prefix}`)
      .setStyle(ButtonStyle.Success)

    const resetSelfBtn = new ButtonBuilder()
      .setCustomId(makeIdResetSelf(ix.guild.id))
      .setLabel('내 닉 초기화')
      .setStyle(ButtonStyle.Secondary)

    const row = new ActionRowBuilder().addComponents(applySelfBtn, resetSelfBtn)

    const embed = new EmbedBuilder()
      .setTitle('관전 태그 패널')
      .setDescription([
        `누구나 버튼을 눌러 **본인** 닉네임에 적용/초기화할 수 있어요.`,
        `접두사: \`${prefix}\``
      ].join('\n'))

    return ix.reply({ embeds: [embed], components: [row] }) // 공개 메시지
  }

  if (ix.isButton() && ix.customId.startsWith('wt|')) {
    try {
      await ix.deferReply({ ephemeral: true }).catch(() => {})

      const parts = ix.customId.split('|')
      const action = parts[1]

      if (action === 'applyself') {
        const gid = parts[2], b64 = parts[3]
        if (ix.guild?.id !== gid) return ix.editReply({ content: '올바르지 않은 길드입니다.' })
        const prefix = dec(b64 || '')
        if (!prefix) return ix.editReply({ content: '접두사가 비어 있습니다.' })
        const targetMember = await ix.guild.members.fetch(ix.user.id)
        const res = await applyPrefix(targetMember, prefix)
        return ix.editReply({ content: res.msg })
      }
      if (action === 'resetself') {
        const gid = parts[2]
        if (ix.guild?.id !== gid) return ix.editReply({ content: '올바르지 않은 길드입니다.' })
        const targetMember = await ix.guild.members.fetch(ix.user.id)
        const res = await resetNick(targetMember)
        return ix.editReply({ content: res.msg })
      }

      return ix.editReply({ content: '알 수 없는 동작입니다.' })
    } catch {
      if (ix.deferred || ix.replied) {
        return ix.editReply({ content: '처리 중 오류가 발생했습니다.' }).catch(()=>{})
      } else {
        return ix.reply({ content: '처리 중 오류가 발생했습니다.', flags: 1 << 6 }).catch(()=>{})
      }
    }
  }
})

client.login(process.env.DISCORD_TOKEN)
