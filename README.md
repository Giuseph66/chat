# ChatApp com Expo e WhatsApp Multi-Device (via Neurelix API)

Este é um aplicativo de chat que se conecta à API WhatsApp Multi-Device da Neurelix, permitindo gerenciar conversas e contatos. Ele oferece suporte a temas claro/escuro, visualização de mídia (imagens, vídeos, documentos, stickers) e um chatbot básico com Gemini API.

## Funcionalidades

- **Listagem de Conversas**: Exibe suas conversas recentes.
- **Listagem de Contatos**: Filtra contatos e grupos, com busca por nome/número.
- **Visualização de Chat**: Carrega histórico de mensagens com suporte a:
  - Mensagens de texto
  - Imagens (com visualizador de zoom)
  - Vídeos (com player embutido)
  - Documentos (com download e compartilhamento)
  - Stickers
  - Reações (emojis sobre as mensagens)
- **Envio de Mensagens**: Envia mensagens de texto via API.
- **Chatbot Inteligente**: Um chatbot básico que responde com base no histórico da conversa (via Google Gemini API).
- **Temas Dinâmicos**: Suporte a modo claro e escuro, adaptando a UI automaticamente.
- **Configuração de Instância**: Seleção e gerenciamento de instâncias da API Neurelix.

## Instalação

Para configurar e rodar o projeto localmente, siga os passos:

1.  **Clone o repositório:**
    ```bash
    git clone <URL_DO_SEU_REPOSITORIO>
    cd chat
    ```

2.  **Instale as dependências:**
    ```bash
    npm install
    npx expo install expo-av expo-file-system expo-sharing react-native-image-zoom-viewer
    ```

3.  **Configuração da API Neurelix:**
    Abra `lib/db.ts` e atualize `API_URL` com o IP do seu servidor Neurelix:
    ```typescript
    let API_URL = 'http://SEU_IP:2653/api'; // Substitua pelo IP do seu servidor
    ```
    Certifique-se também de que sua chave `apikey` esteja configurada corretamente onde for necessário (ex: `app/(tabs)/config.tsx`, `app/chat/[id].tsx`).

4.  **Configuração da Google Gemini API (para chatbot):**
    No arquivo `app/chat/[id].tsx`, atualize `key_google` com sua chave de API do Google Gemini:
    ```typescript
    const key_google = 'SUA_CHAVE_API_GOOGLE_GEMINI'; // Substitua pela sua chave
    ```

5.  **Inicie o aplicativo:**
    ```bash
    npx expo start
    ```
    Isso abrirá o Metro Bundler no seu navegador. Você pode então rodar o app no seu emulador/simulador ou no Expo Go.

## Estrutura do Projeto

- `app/`: Contém as telas principais do aplicativo, utilizando roteamento baseado em arquivos do Expo Router.
  - `(tabs)/`: Telas da navegação por abas (Conversas, Contatos, Config).
  - `chat/[id].tsx`: Tela de chat com o histórico de mensagens.
  - `contact/[id].tsx`: Tela de perfil do contato.
- `components/`: Componentes reutilizáveis para tipos de mensagem (ImageMessage, VideoMessage, DocumentMessage, StickerMessage, AudioPlayer).
- `lib/db.ts`: Lógica de conexão com a API Neurelix (fetch de conversas, contatos, envio de mensagens).
- `lib/useWebSocket.ts`: Hook para gerenciamento da conexão WebSocket.
- `contexts/InstanceContext.tsx`: Contexto React para gerenciar a instância selecionada da API.
- `constants/Colors.ts`: Definições de cores para o tema claro e escuro.
- `types/expo-sharing.d.ts`: Declaração de tipo para o módulo `expo-sharing` (para evitar erros de TypeScript).

## Contribuição

Sinta-se à vontade para contribuir com melhorias, correções de bugs ou novas funcionalidades. Abra um *pull request* ou crie uma *issue* no repositório.

## Licença

Este projeto está licenciado sob a [MIT License](LICENSE). # chat
