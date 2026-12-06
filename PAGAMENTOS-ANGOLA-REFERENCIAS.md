# Métodos de pagamento em Angola — notas de integração para o 3W

Pesquisa realizada em 6 de dezembro de 2026, para apoiar a seleção posterior no Manager. Esta lista é um catálogo prático de opções relevantes para cobranças online a vendedores, não uma garantia de que todos os fornecedores aceitem o modelo comercial do 3W. Confirmação em Kz/AOA, taxas, liquidação, elegibilidade de marketplace e contratos devem ser verificadas directamente antes de activar cada método.

## Opções encontradas

**MULTICAIXA Express / EMIS GPO.** A EMIS descreve o Gateway de Pagamentos Online para comerciantes, com integração por API ou iFrame e pagamentos por MULTICAIXA Express/QR. A adesão é feita através do banco de apoio e a integração pode exigir testes e certificação. A página actual consultada não confirma que pagamento por referência ou cartão estejam disponíveis em produção neste produto; não os activar como se fossem funcionalidades verificadas sem confirmação escrita da EMIS/banco. A liquidação em Kz também deve ser confirmada no contrato. [1] [2] [3]

**AppyPay — Referência Multicaixa e MULTICAIXA Express.** A documentação e FAQ da AppyPay descrevem pedidos por API, pagamento por referência com Entidade/Referência/Valor e notificações de pagamento; a página de referência afirma geração individual e confirmação ao comerciante. A contratação requer proposta/contrato e autorização do banco de apoio. Embora o fornecedor anuncie soluções para marketplaces, aceitação do modelo de subcomerciantes, divisão de fundos, moeda de liquidação em Kz e webhooks com garantias específicas precisam de confirmação contratual. [4] [5] [6] [7]

**PayPay Africa Business.** A FAQ oficial declara que comerciantes podem integrar pagamentos em websites e que a moeda aceite é Kwanza (AOA/Kz). A documentação oficial descreve API, consulta de estado, notificações assíncronas e Multicaixa Reference; para a referência, a documentação indica valor acima de 1.000 Kz. A adesão requer conta empresarial, contrato e credenciais do fornecedor. A elegibilidade do 3W e detalhes de liquidação devem ser confirmados. [8] [9]

**UNITEL Money.** A UNITEL Money permite registo de comerciantes e pagamentos móveis. A AppyPay anuncia uma integração online com pedido por API/checkout/link e notificação após o cliente autorizar; uma API directa própria da UNITEL Money, referência única e detalhes de reconciliação não foram confirmados nas fontes consultadas. [10] [11] [12]

**Afrimoney.** A Africell anunciou pagamentos a comerciantes em Angola e o BNA lista a Africell Money como prestadora de serviços de pagamentos móveis. Não foi encontrada documentação oficial pública suficiente para confirmar API de checkout, webhooks, referência individual ou reconciliação automática para marketplace. Até confirmação escrita do fornecedor, tratar como método assistido/manual, não como gateway online. [13] [14]

**Transferência bancária manual.** O comprador transfere para uma conta da empresa; o Manager só deve activar o plano depois de confirmar o crédito directamente no banco. Uma transferência comum não é automaticamente conciliável e não é equivalente a pagamento por referência.

**Pagamento por referência.** É diferente de inserir uma referência fixa ou uma conta bancária nas instruções. Uma referência individual, com montante/validade e estado consultável/notificado, depende do fornecedor, banco e contrato. A configuração atual do 3W permite registar e entregar manualmente a referência atribuída pelo Manager, mas não gera referências automaticamente; isso requer a API e credenciais do fornecedor escolhido e um webhook validado.

## Regras de segurança para a implementação

- A cobrança no esquema Supabase começa desligada.
- Um pedido de pagamento fica pendente; só um Manager pode confirmar após verificar a transação no banco/provedor.
- O Manager pode guardar a referência atribuída externamente num pedido pendente. O sistema ainda não solicita pagamentos a um gateway nem confirma notificações do provedor.
- Não introduzir chaves API, palavras-passe ou dados de cartão no Manager. Credenciais futuras deverão ficar em segredos de servidor e o callback deverá ser autenticado/verificado.
- Não activar simultaneamente métodos que ainda não tenham contrato, instruções válidas e um processo operacional de reconciliação.

## Fontes

[1]: https://multicaixa.ao/pt/oferta/canais/comerciantes/gateway-de-pagamentos-online/ "EMIS MULTICAIXA Gateway de Pagamentos Online"
[2]: https://emis.ao/parceiros/ "EMIS Parceiros e integração"
[3]: https://multicaixa.ao/noticias/lancamento-da-gateway-de-pagamento-online/ "EMIS anúncio sobre o lançamento do Gateway de Pagamentos Online"
[4]: https://www.appypay.ao/pagamentos-referencia "AppyPay pagamentos por referência"
[5]: https://www.appypay.ao/faqs "AppyPay perguntas frequentes"
[6]: https://appypay.stoplight.io/docs/appypay-payment-gateway/e36aeb2e2fb52-intro "AppyPay documentação API"
[7]: https://www.appypay.ao/api-info "AppyPay informações de API"
[8]: https://paypayafrica.com/angola/en/faqs-corporativa "PayPay Africa perguntas frequentes para empresas"
[9]: https://portal.paypayafrica.com/dist/guide/apidoc_pt.html "PayPay Africa documentação API"
[10]: https://unitelmoney.ao/seja-nosso-parceiro/comerciante-unitel-money/ "UNITEL Money registo de comerciantes"
[11]: https://unitelmoney.ao/ "UNITEL Money Angola"
[12]: https://www.appy.co.ao/unitel-money "AppyPay integração UNITEL Money"
[13]: https://www.africell.com/story/afrimoney-launch-angola/ "Africell anúncio Afrimoney Angola"
[14]: https://www.bna.ao/service/rest/file/getPDF/v2?url=_layouts%2F15%2FDocIdRedir.aspx%3FID%3DAE2CRDQUTFAC-1955507033-272 "Banco Nacional de Angola prestadores de serviços de pagamentos móveis"
